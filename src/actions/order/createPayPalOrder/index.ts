'use server'

import { prisma } from '@/lib/db/prisma'
import { codes } from '@/utils'
import { paypal } from '@/lib/paypal'
import { getServerSession } from '@/server-utils'
import { Prisma } from '@/generated/prisma/client'
import type { PaymentStatus } from '@/types'

/* ========================================================================

======================================================================== */
///////////////////////////////////////////////////////////////////////////
//
// Used in src/app/(root)/order/[id]/OrderDetailsTable.tsx
//
// This is a Server Action, so orderId is untrusted client input. Security
// comes from:
//
//   1. Authentication + ownership: only the order's owner can start a
//      payment for it. (This matches approvePayPalOrder.)
//
//   2. The amount sent to PayPal is built from order.totalPrice loaded from
//      OUR database. Nothing about the price comes from the client.
//
//   3. The PayPal order id is saved in order.paymentStatus.id. This is what
//      approvePayPalOrder checks BEFORE capturing, so only the PayPal order
//      created here can ever be captured for this order.
//
//   4. A paid order is never touched. Overwriting paymentStatus on a paid
//      order would destroy the real payment record.
//
///////////////////////////////////////////////////////////////////////////

export async function createPayPalOrder(orderId: string) {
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

    // Get order from database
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
    // Owner  ONLY. Admins don't pay on behalf of customers (they use the
    // MarkAsPaid button for COD), and approvePayPalOrder is owner-only too,
    // so letting an admin create the PayPal order would just lead to a
    // dead end at approval time.

    const userId = session.user.id

    const isOwner = userId === order.userId

    // Alternatively, to be more opaque you could send back codes.NOT_FOUND.
    if (!isOwner) {
      return {
        code: codes.FORBIDDEN,
        data: null,
        message: 'You are not authorized to pay for this order.',
        success: false
      }
    }

    /* ======================
         Order State
    ====================== */
    // A paid order's paymentStatus holds the real payment record. Creating a
    // new PayPal order would overwrite it, so refuse.

    if (order.paymentStatus.paidAt) {
      return {
        code: codes.CONFLICT,
        data: null,
        message: 'The order has already been paid.',
        success: false
      }
    }

    if (order.paymentMethod !== 'PayPal') {
      return {
        code: codes.BAD_REQUEST,
        data: null,
        message: 'This order is not set up to be paid with PayPal.',
        success: false
      }
    }

    /* ======================
      Create PayPal Order
    ====================== */
    // The amount comes from the order in the database, never from the client.

    const paypalOrder = await paypal.createOrder(order.totalPrice)

    /* ======================
    Save the PayPal order id
    ====================== */
    ///////////////////////////////////////////////////////////////////////////
    //
    // approvePayPalOrder compares data.orderID to this id before capturing.
    //
    // updateMany with `isPaid: false` is the same compare-and-set used in
    // updateOrderToPaid. If the order got paid between the check above and
    // now, nothing is overwritten.
    //
    // Each call replaces the previous PayPal order id, so only the most
    // recently created PayPal order can be captured. That's intentional:
    // clicking the button twice, or using two tabs, can't leave multiple
    // capturable PayPal orders for one order.
    //
    // status 'CREATED' is PayPal's own term for an order that exists but
    // isn't approved or captured yet. paymentStatus.paidAt ('' or ISO string)
    // is what says whether the order has actually been paid.
    //
    ///////////////////////////////////////////////////////////////////////////

    const paymentStatus: PaymentStatus = {
      // Note: The PAYPAL_ORDER type was generated from the official spec:
      // https://developer.paypal.com/api/orders/v2/schema.yaml
      // There, the id type is optional. However, it's highly unlikely that
      // it would not exist on a successful response. Nonetheless, we need
      // to appease TypeScript with || ''. Other options include erroring out
      // and/or logging to Sentry.
      id: paypalOrder.id || '',
      emailAddress: session.user.email,
      // PayPal later marks this as "COMPLETED" through the logic in the
      // approvePayPalOrder() server action - status: captureData.status.
      // Similarly, the Stripe webhook API endpoint explicitly sets status: 'COMPLETED'.
      //
      // In the original implementation status here was set here only as status: ''.
      // However, it makes more sense to do status: 'CREATED',
      status: 'CREATED',
      // At this point it's not payed for yet.
      pricePaid: '0.00',
      paidAt: ''
    }

    // # Why order.updateMany?
    const { count } = await prisma.order.updateMany({
      where: {
        id: orderId,

        // ⚠️ Never overwrite a paid order!
        OR: [
          { paymentStatus: { path: ['paidAt'], equals: Prisma.JsonNull } },
          { paymentStatus: { path: ['paidAt'], equals: '' } }
        ]
      },
      data: {
        paymentStatus: paymentStatus
      }
    })

    if (count === 0) {
      return {
        code: codes.CONFLICT,
        data: null,
        message: 'The order has already been paid.',
        success: false
      }
    }

    return {
      code: codes.CREATED,
      data: { paypalOrderId: paypalOrder.id },
      message: 'PayPal order created.',
      success: true
    }
  } catch (err) {
    console.error('createPayPalOrder failed:', err)
    return {
      code: codes.INTERNAL_SERVER_ERROR,
      data: null,
      message: 'Internal Server Error.',
      success: false
    }
  }
}

export type CreatePayPalOrderResponse = ReturnType<typeof createPayPalOrder>
export type CreatePayPalOrderResolvedResponse = Awaited<CreatePayPalOrderResponse>
export type CreatePayPalOrderResolvedResponseData = CreatePayPalOrderResolvedResponse['data']
