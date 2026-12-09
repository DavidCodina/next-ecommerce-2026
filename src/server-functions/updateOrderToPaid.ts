///////////////////////////////////////////////////////////////////////////
//
// This server-only function is similar to updateOrderToPaid in src/actions.
// However this version does not do an authentication/authorization check.
// Moreover, it's not a server action. If it was, any client could call it directly,
// and without the auth check, you'd then have a pretty big security vulnerability.
//
// Instead, what's happening is that this version of updateOrderToPaid is ONLY
// called on the server by the Stripe webhook endpoint where we've performed
// the signature verification, or the PayPal approvePayPalOrder() server action
// after we've authenticated and authorized the user.
//
///////////////////////////////////////////////////////////////////////////

// ❌ 'use server'
import 'server-only'

import { prisma } from '@/lib/db/prisma'
import { codes } from '@/utils'
import type { PaymentResult } from '@/types'

/* ======================
    Internal error type
====================== */
// Lets us throw from inside the transaction (which rolls everything back)
// and still return a specific code to the caller.

class OrderUpdateError extends Error {
  code: string

  constructor(code: string, message: string) {
    super(message)
    this.code = code
  }
}

/* ========================================================================

======================================================================== */

export async function updateOrderToPaid({
  orderId,
  paymentResult,
  amountReceivedInCents,
  currency
}: {
  orderId: string
  paymentResult?: PaymentResult
  amountReceivedInCents: number
  currency: string
}) {
  try {
    /* ======================
         Transaction
    ====================== */
    // Transaction to update order and account for product stock

    const _updatedOrder = await prisma.$transaction(async (tx) => {
      /* ======================
          Load the order
      ====================== */
      // Read inside the transaction so everything below sees one consistent snapshot of the order.

      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { orderItems: true }
      })

      if (!order) {
        throw new OrderUpdateError(codes.NOT_FOUND, 'Order not found.')
      }

      /* ======================
          Already paid?
      ====================== */
      ///////////////////////////////////////////////////////////////////////////
      //
      // Fast path for duplicate deliveries. The atomic update below is
      // what actually guarantees safety; this just gives a clean message.
      //
      // If the order was paid by the SAME charge, this is just Stripe
      // re-delivering the event, which is harmless. If it was paid by a
      // DIFFERENT charge, the customer has been charged twice (e.g. paying
      // from two tabs). The route still returns 200 either way, so we log
      // it loudly here, because money has been taken and nothing else
      // would flag it.
      //
      ///////////////////////////////////////////////////////////////////////////

      if (order.isPaid) {
        const existing = order.paymentResult

        if (existing?.id !== paymentResult?.id) {
          ///////////////////////////////////////////////////////////////////////////
          //
          // Leave this in for production. These are server-side logs, so nothing reaches the browser,
          // and they hold only ids and amounts (no card data, no email, no secrets). More importantly,
          // several failure modes in this flow return a 200 to Stripe, so the log line is the only signal you'll ever get.
          //
          // The caveat is that console.error only helps if someone sees it. On most hosts (Vercel, for example)
          // the logs are retained briefly and nobody is watching them. For a store that takes real payments,
          // use something like Sentry.
          //
          ///////////////////////////////////////////////////////////////////////////
          console.error(
            `Possible double charge: order ${orderId} was already paid by ` +
              `${existing?.id}, but charge ${paymentResult?.id} also succeeded. ` +
              `This needs a refund.`
          )
        }

        throw new OrderUpdateError(codes.CONFLICT, 'The order has already been paid.')
      }

      /* ======================
          Validate Payment
      ====================== */
      ///////////////////////////////////////////////////////////////////////////
      //
      // Even with a validly signed event, we don't blindly trust that the
      // payment matches this order. In theory this blocks the "pay $1, point
      // the metadata at a $500 order" attack. Since the server sets
      // metadata.orderId itself, that shouldn't be reachable, so this is
      // defense in depth.
      //
      // order.totalPrice is a string in dollars (hence Number()), and it's a
      // snapshot taken when the order was created. Even if product prices
      // change before the customer pays, the check still passes, because the
      // PaymentIntent was created from this same stored total. This assumes
      // orders are immutable once created.
      //
      // Assumes a USD-only store.
      //
      ///////////////////////////////////////////////////////////////////////////

      const expectedAmountInCents = Math.round(Number(order.totalPrice) * 100)

      if (amountReceivedInCents !== expectedAmountInCents || currency.toLowerCase() !== 'usd') {
        throw new OrderUpdateError(
          codes.BAD_REQUEST,
          `Payment mismatch for order ${orderId}: expected ` +
            `${expectedAmountInCents} usd, received ` +
            `${amountReceivedInCents} ${currency}.`
        )
      }

      // ⚠️ Stronger binding (recommended): store the PaymentIntent id on the
      // order when you create it, then also require that it matches
      // charge.payment_intent here.

      /* ======================
        Atomic paid-transition
      ====================== */
      // updateMany with `isPaid: false` in the WHERE clause is a
      // compare-and-set. If two webhook deliveries race, the database lets
      // exactly one of them flip the flag; the other gets count === 0 and
      // throws, rolling back before it touches stock. This makes retries
      // and duplicate deliveries safe.

      const { count } = await tx.order.updateMany({
        where: { id: orderId, isPaid: false },
        data: {
          isPaid: true,
          paidAt: new Date(),
          paymentResult
        }
      })

      if (count === 0) {
        throw new OrderUpdateError(codes.CONFLICT, 'The order has already been paid.')
      }

      /* ======================
          Decrement Stock
      ====================== */
      ///////////////////////////////////////////////////////////////////////////
      //
      // Runs only for the single delivery that won the race above, and
      // inside the same transaction, so stock and paid status never drift
      // apart. Stock can go negative here because the customer has already
      // paid.
      //
      // ⚠️ Decide how to handle oversells (backorder/refund) rather than
      // failing the webhook and leaving a paid charge on an unpaid order.
      //
      ///////////////////////////////////////////////////////////////////////////

      for (const item of order.orderItems) {
        await tx.product.update({
          where: { id: item.productId },
          data: { stock: { decrement: item.qty } }
        })
      }

      // Not needed for Stripe or PayPal.
      // return tx.order.findUniqueOrThrow({
      //   where: { id: orderId },
      //   include: { orderItems: true,  user: { select: { name: true, email: true } } }
      // })
    })

    return {
      code: codes.UPDATED,
      // Not needed for Stripe or PayPal
      // data: serializeData(updatedOrder),
      data: null,
      message: 'The order has been updated as paid.',
      success: true
    }
  } catch (error) {
    // Expected failures (not found, already paid, mismatch) keep their
    // specific code so the webhook route can decide whether Stripe should
    // retry.
    //
    // ⚠️ Anything unexpected becomes a 500-style failure, which makes Stripe retry later.

    ///////////////////////////////////////////////////////////////////////////
    //
    // # Task 1: Follow up on this thread related to lib/paypal:
    // # https://claude.ai/chat/b38c498f-b530-4b73-b50f-e8b6306baeda
    //
    // # Task 2: Ask AI to verify and elaborate on the above point.
    //
    // # Task 3: Based on this version. Have AI refactor the actual admin version of updateOrderToPaid server action.
    //
    // # Task 4: Complete Stripe webhook implementation. Possibly move the API endpoint into api/public, or find out it's exaxt URL.
    //
    // # Task 5: Push to Vercel and test both PayPal and Stripe flows.
    //
    // # Task 6: See order/[id]/page.tsx - store the PaymentIntent id on the order
    //
    // # Task 7: Disable registration form for the prod version.
    //

    ///////////////////////////////////////////////////////////////////////////

    if (error instanceof OrderUpdateError) {
      return {
        code: error.code,
        data: null,
        message: error.message,
        success: false
      }
    }

    console.error('updateOrderToPaid failed:', error)

    return {
      code: codes.INTERNAL_SERVER_ERROR,
      data: null,
      message: 'Internal Server Error.',
      success: false
    }
  }
}
