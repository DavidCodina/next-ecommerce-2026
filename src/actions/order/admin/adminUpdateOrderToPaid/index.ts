'use server'

import { prisma } from '@/lib/db/prisma'
import { codes } from '@/utils'
import { getServerSession } from '@/server-utils'
// #  import { z } from 'zod'
import type { PaymentResult } from '@/types'

// The shared, server-only function, also used by the Stripe
// webhook and approvePayPalOrder() server action..
import { updateOrderToPaid } from '@/server-functions'

type UpdatedOrderData = Awaited<ReturnType<typeof updateOrderToPaid>>['data']
type UpdateOrderNonNullableData = NonNullable<UpdatedOrderData>

/* ========================================================================

======================================================================== */
///////////////////////////////////////////////////////////////////////////
//
// This is an admin-only Server Action, so it's callable by any
// client. Security comes from the authentication and authorization checks
// below. After those pass, the actual state change is delegated to the
// shared updateOrderToPaid(), which provides the atomic paid-transition
// (compare-and-set) and the stock decrement in a single transaction.
//
///////////////////////////////////////////////////////////////////////////

export async function adminUpdateOrderToPaid({
  orderId,
  paymentResult
}: {
  orderId: string
  paymentResult?: PaymentResult
}) {
  // # Validate orderId, maybe paymentResult

  try {
    /* ======================
         Authentication
    ====================== */
    const session = await getServerSession()

    if (!session) {
      return {
        code: codes.UNAUTHORIZED,
        data: null,
        message: 'User must be authenticated.',
        success: false
      }
    }

    const isAdmin = session.user.role === 'ADMIN'
    if (!isAdmin) {
      return {
        code: codes.FORBIDDEN,
        data: null,
        message: 'User must be an admin.',
        success: false
      }
    }

    /* ======================
            Get Order
    ====================== */

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      // Select only the two fields we still need. updateOrderToPaid()
      // loads the order items itself, inside its own transaction.
      select: { isPaid: true, totalPrice: true }
    })

    if (!order) {
      return {
        code: codes.NOT_FOUND,
        data: null,
        message: 'Order not found.',
        success: false
      }
    }

    ///////////////////////////////////////////////////////////////////////////
    //
    // Note: The updateOrderToPaid() server-function below also handles already-paid
    // orders, but it treats "paid by a different charge id" as a possible
    // double charge and logs "This needs a refund." An admin clicking the
    // button on an order that's already paid isn't a double charge, so this
    // check stops that false alarm and gives a clean message right away.
    // If two requests race past it, updateOrderToPaid()'s atomic
    // compare-and-set still guarantees only one wins.
    //
    ///////////////////////////////////////////////////////////////////////////

    if (order.isPaid) {
      return {
        code: codes.CONFLICT,
        data: null,
        message: 'The order has already been paid',
        success: false
      }
    }

    /* ======================
    Transaction (Delegation)
    ====================== */
    ///////////////////////////////////////////////////////////////////////////
    //
    // Delegate to the transaction to updateOrderToPaid() server function.
    // updateOrderToPaid() requires an amount and currency. For an admin
    // marking an order as paid (e.g. cash on delivery) there's no payment
    // provider reporting what was collected, so the admin is attesting that
    // the full total was received. That means the amount check is satisfied
    // by construction here. It does NOT protect this path, and the
    // admin-only authorization above is what does. (Making these parameters
    // optional in the shared function would be worse: callers that forget to
    // pass them, like the Stripe webhook, would silently skip the check.)
    //
    ///////////////////////////////////////////////////////////////////////////

    const result = await updateOrderToPaid({
      orderId,
      amountReceivedInCents: Math.round(Number(order.totalPrice) * 100),
      currency: 'usd',
      paymentResult,
      // Ask the shared function to return the updated order. It's
      // read inside its transaction, so if that read fails, nothing is
      // marked paid and the failure below is truthful.
      returnUpdatedOrder: true
    })

    // If updateOrderToPaid() was unsuccessful for any reason,
    // send back the specific code and message.
    if (!result.success) {
      return {
        code: result.code,
        data: null,
        message: result.message,
        success: false
      }
    }

    /* ======================
            Response
    ====================== */

    // Already serialized inside updateOrderToPaid(), but TypeScript still thinks it could be null.
    const serializedData = result.data as UpdateOrderNonNullableData

    return {
      code: codes.UPDATED,
      data: serializedData,
      message: 'The order has been updated as paid.',
      success: true
    }
  } catch (err) {
    // Log unexpected errors (e.g. the session lookup or the first query failing).
    console.error('adminUpdateOrderToPaid failed:', err)

    return {
      code: codes.INTERNAL_SERVER_ERROR,
      data: null,
      message: 'Internal Server Error.',
      success: false
    }
  }
}

// #  sendPurchaseReceipt({
// #   order: {
// #     ...updatedOrder,
// #     shippingAddress: updatedOrder.shippingAddress as ShippingAddress,
// #     paymentResult: updatedOrder.paymentResult as PaymentResult
// #   }
// # })
