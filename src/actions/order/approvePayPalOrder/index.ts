'use server'

import { revalidatePath } from 'next/cache'

import { prisma } from '@/lib/db/prisma'
import { codes } from '@/utils'
import { paypal } from '@/lib/paypal'
import { getServerSession } from '@/server-utils'
import { updateOrderToPaid } from '@/server-functions'
import { sendPurchaseReceipt } from '@/lib/email'

import type { PaymentStatus, ShippingAddress } from '@/types'

/* ========================================================================

======================================================================== */
///////////////////////////////////////////////////////////////////////////
//
// Used in src/app/(root)/order/[id]/OrderDetailsTable.tsx
//
// Note: data.orderID is what's specifically expected by the types for PayPalButtons from '@paypal/react-paypal-js'
//
//   <PayPalButtons createOrder={handleCreatePayPalOrder} onApprove={handleApprovePayPalOrder} />
//
//   type PayPalButtonOnApprove = (data: OnApproveData, actions: OnApproveActions) => Promise<void>;
//
//   type OnApproveData = {
//     billingToken?: string | null
//     facilitatorAccessToken?: string
//     orderID: string
//     payerID?: string | null
//     paymentID?: string | null
//     subscriptionID?: string | null
//     authCode?: string | null
//   }
//
// Unlike Stripe, there's no signature-verified webhook here. This is a Server
// Action, so it's callable by any client, and EVERYTHING it receives
// (orderId, data.orderID) is untrusted. Security comes from:
//
//   1. Authentication + ownership: only the order's owner can pay for it.
//
//   2. Binding BEFORE capture: data.orderID must be the PayPal order we
//      created for THIS order (stored in order.paymentStatus.id by
//      createPayPalOrder). Otherwise a caller could make us capture some
//      other PayPal order.
//
//   3. The capture response comes straight from PayPal's API (server to
//      server), so its amount and currency can be trusted.
//
//   4. updateOrderToPaid re-checks that amount against order.totalPrice.
//
///////////////////////////////////////////////////////////////////////////

export async function approvePayPalOrder(orderId: string, data: { orderID: string }) {
  try {
    const session = await getServerSession()

    if (!session) {
      return {
        code: codes.UNAUTHORIZED,
        data: null,
        message: 'User must be authenticated.',
        success: false
      }
    }

    /* ======================
          Load Order
    ====================== */

    const order = await prisma.order.findFirst({
      where: {
        id: orderId
      }
    })

    if (!order) {
      return {
        code: codes.NOT_FOUND,
        data: null,
        message: 'Order not found.',
        success: false
      }
    }

    /* ======================
         Authorization
    ====================== */
    // Being logged in isn't enough. Without this, any user could try to
    // pay for (or probe) someone else's order.

    if (order.userId !== session.user.id) {
      return {
        code: codes.UNAUTHORIZED,
        data: null,
        message: 'You are not authorized to pay for this order.',
        success: false
      }
    }

    // Don't capture money for an order that's already paid.
    if (order.paymentStatus.paidAt) {
      return {
        code: codes.CONFLICT,
        data: null,
        message: 'The order has already been paid.',
        success: false
      }
    }

    /* ======================
      Bind PayPal Order
    ====================== */
    // This MUST happen BEFORE capturePayment(). data.orderID comes from the
    // client, so we only capture the PayPal order that createPayPalOrder
    // created for this exact order.

    if (!order.paymentStatus || order.paymentStatus.id !== data.orderID) {
      return {
        code: codes.BAD_REQUEST,
        data: null,
        message: 'The PayPal order does not match this order.',
        success: false
      }
    }

    /* ======================
        Capture Payment
    ====================== */

    const captureData = await paypal.capturePayment(data.orderID)
    const capture = captureData?.purchase_units?.[0]?.payments?.captures?.[0]

    // Both the PayPal order AND the individual capture must be COMPLETED.
    // A capture can be PENDING (e.g. under review), and that isn't paid yet.
    if (
      !captureData ||
      typeof captureData !== 'object' ||
      captureData.id !== data.orderID ||
      captureData.status !== 'COMPLETED' ||
      capture?.status !== 'COMPLETED'
    ) {
      return {
        code: codes.INTERNAL_SERVER_ERROR,
        data: null,
        message: 'Error in PayPal payment.',
        success: false
      }
    }

    /* ======================
      Mark Order As Paid
    ====================== */
    // PayPal reports amounts as dollar strings (e.g. "115.00"), so we convert
    // to cents to match what updateOrderToPaid expects. If the value is
    // missing, Number(undefined) is NaN, which fails the amount check
    // safely instead of passing it.

    const pricePaid = capture.amount?.value

    if (typeof pricePaid !== 'string') {
      console.warn('paypal.capturePayment() succeeded, but pricePaid was not a string.')
    }

    const paymentStatus: PaymentStatus = {
      id: captureData.id,
      status: captureData.status,
      emailAddress: captureData.payer?.email_address ?? session.user.email,
      ///////////////////////////////////////////////////////////////////////////
      //
      // Note: The PAYPAL_ORDER type was generated from the official spec:
      // https://developer.paypal.com/api/orders/v2/schema.yaml
      // There, the amount type is optional. However, it's highly unlikely that
      // it would not exist on a successful response. For now we can append: || ''.
      // However, another approach might be to error out beforehand.
      //
      //   if (typeof pricePaid !== 'string') {
      //     const errorMessage = 'paypal.capturePayment() succeeded, but pricePaid was not a string.'
      //     console.error(errorMessage)
      //     return {
      //       code: codes.INTERNAL_SERVER_ERROR,
      //       data: null,
      //       message: errorMessage,
      //       success: false
      //     }
      //   }
      //
      // Or at the very least log the anomaly to Sentry
      //
      ///////////////////////////////////////////////////////////////////////////
      pricePaid: pricePaid || '',
      paidAt: new Date().toISOString()
    }

    const result = await updateOrderToPaid({
      orderId,
      amountReceivedInCents: Math.round(Number(capture.amount?.value) * 100),
      currency: String(capture.amount?.currency_code),
      paymentStatus: paymentStatus
    })

    /* ======================
      sendPurchaseReceipt()
    ====================== */
    // This is more of a side effect, so don't respond with an error if
    // this fails. On the other hand, it's still important to log it.

    const updatedOrder = result.data

    if (result.success) {
      if (updatedOrder) {
        try {
          await sendPurchaseReceipt({
            order: {
              ...updatedOrder,
              shippingAddress: updatedOrder.shippingAddress as ShippingAddress,
              paymentStatus: updatedOrder.paymentStatus
            }
          })
        } catch (err) {
          console.error('sendPurchaseReceipt() failed within Stripe approvePayPalOrder().', err)
        }
      } else {
        console.error(
          `approvePayPalOrder(): Order ${orderId} was marked paid but no order data was returned from updateOrderToPaid(), so the email receipt was not sent.`
        )
      }
    }

    /* ======================

  ====================== */

    // PayPal has already taken the money at this point, and unlike Stripe
    // there's no webhook retry, so a failure here must be logged loudly.

    if (!result.success) {
      console.error(
        `PayPal capture ${captureData.id} succeeded but order ${orderId} ` +
          `could not be marked paid: ${result.message}`
      )

      return {
        code: result.code,
        data: null,
        message: 'Your payment was received, but we could not update your order. Please contact support.',
        success: false
      }
    }

    // ! I probably don't want to do this...
    // ! Done in video 83 at 5:20.
    revalidatePath(`/order/${orderId}`)

    return {
      code: codes.UPDATED,
      data: null,
      success: true,
      message: 'The order has been paid.'
    }
  } catch (err) {
    // Note: the exception could come after money has been taken, for example paypal.capturePayment
    // throwing on a timeout, or something unexpected in the capture parsing. With no log, you'd have
    // a customer who paid, an unpaid order, and nothing to search for. Use Sentry here.
    console.error('approvePayPalOrder failed:', err)

    return {
      code: codes.INTERNAL_SERVER_ERROR,
      data: null,
      message: 'Internal Server Error.',
      success: false
    }
  }
}

export type ApprovePayPalOrderResponse = ReturnType<typeof approvePayPalOrder>
export type ApprovePayPalOrderResolvedResponse = Awaited<ApprovePayPalOrderResponse>
export type ApprovePayPalOrderResolvedResponseData = ApprovePayPalOrderResolvedResponse['data']
