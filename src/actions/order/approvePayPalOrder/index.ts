'use server'

import { revalidatePath } from 'next/cache'

import { prisma } from '@/lib/db/prisma'
import { codes } from '@/utils'
import { paypal } from '@/lib/paypal'
import { getServerSession } from '@/server-utils'
import { updateOrderToPaid } from '@/server-functions'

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
//      created for THIS order (stored in order.paymentResult.id by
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
          Load order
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
    if (order.isPaid) {
      return {
        code: codes.CONFLICT,
        data: null,
        message: 'The order has already been paid.',
        success: false
      }
    }

    /* ======================
      Bind PayPal order
    ====================== */
    // This MUST happen BEFORE capturePayment(). data.orderID comes from the
    // client, so we only capture the PayPal order that createPayPalOrder
    // created for this exact order.

    if (!order.paymentResult || order.paymentResult.id !== data.orderID) {
      return {
        code: codes.BAD_REQUEST,
        data: null,
        message: 'The PayPal order does not match this order.',
        success: false
      }
    }

    /* ======================
      Capture the payment
    ====================== */

    ///////////////////////////////////////////////////////////////////////////
    //
    // Here are the shapes for captureData and capture.
    //
    // captureData: {
    //   id: '3NR29253YS715394K',
    //   status: 'COMPLETED',
    //   payment_source: { paypal: [Object] },
    //   purchase_units: [ [Object] ],
    //   payer: {
    //     name: [Object],
    //     email_address: 'joe@example.com',
    //     payer_id: 'Q8KL5RFQZQ5PC',
    //     address: [Object]
    //   },
    //   links: [ [Object] ]
    // }
    //
    // capture: {
    //   id: '23W42216L7404010N',
    //   status: 'COMPLETED',
    //   amount: { currency_code: 'USD', value: '137.93' },
    //   final_capture: true,
    //   seller_protection: { status: 'ELIGIBLE', dispute_categories: [Array] },
    //   seller_receivable_breakdown: {
    //     gross_amount: [Object],
    //     paypal_fee: [Object],
    //     net_amount: [Object]
    //   },
    //   links: [ [Object], [Object], [Object] ],
    //   create_time: '2026-12-09T20:43:33Z',
    //   update_time: '2026-12-09T20:43:33Z'
    // }
    //
    // # Ideally, it would be better if we can have some sort of typing from PayPal.
    //
    ///////////////////////////////////////////////////////////////////////////

    const captureData: any = await paypal.capturePayment(data.orderID)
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
      Mark order as paid
    ====================== */
    // PayPal reports amounts as dollar strings (e.g. "115.00"), so we convert
    // to cents to match what updateOrderToPaid expects. If the value is
    // missing, Number(undefined) is NaN, which fails the amount check
    // safely instead of passing it.

    const result = await updateOrderToPaid({
      orderId,
      amountReceivedInCents: Math.round(Number(capture.amount?.value) * 100),
      currency: String(capture.amount?.currency_code),
      paymentResult: {
        id: captureData.id,
        status: captureData.status,
        emailAddress: captureData.payer?.email_address ?? '',
        pricePaid: capture.amount?.value
      }
    })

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
