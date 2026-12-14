///////////////////////////////////////////////////////////////////////////
//
// ⚠️ Note: this server-only function does not do an authentication/authorization check.
// It's up to the consuming code to provide its own check. Moreover, it's NOT a server action.
// If it was, any client could call it directly,and without the auth check, you'd then have a
// pretty big security vulnerability.
//
// This function is called by the following server code:
//
//   - The Stripe webhook endpoint, where we've performed the signature verification
//
//   - The PayPal approvePayPalOrder() server action, after we've authenticated
//     and authorized the user
//
//   - The adminUpdateOrderToPaid() server action, after we've
//     authenticated and authorized the admin
//
///////////////////////////////////////////////////////////////////////////

// ❌ 'use server'
import 'server-only'

import { prisma } from '@/lib/db/prisma'
import { CustomError, codes, serializeData } from '@/utils'

import type { PaymentResult } from '@/types'

/* ========================================================================

======================================================================== */
///////////////////////////////////////////////////////////////////////////
//
// ` Task 1: Push to Vercel and test both PayPal and Stripe flows, including sendPurchaseReceipt().
//
// # Task 2: See order/[id]/page.tsx - store the PaymentIntent id on the order
//
// # Task 3A: rename all admin server actions such that 'admin' is prepended.
// # Task 3B: Move all admin server actions into src/actions/admin
//
// # Task 4: Update Stripe Elements Integration to use newer API.
//
// # Task 5: Set up local development Stripe webhook logic.
// # Try Stripe CLI before reaching for ngrok.
//
// # Task 6: The PayPal flow also needs a success screen.
//
// # Task 7: Add updated at to various Prisma schemas.
//
// # Task 8: Review problem with Prisma Order schema:
// # user       User        @relation(fields: [userId], references: [id], onDelete: Cascade)
//
// # Task 9: Standardize the uuid format in schema.prisma. (i.e., fix Better Auth schemas).
//
// # Task 10: Update forms with TanStack form.
//
// # Task 11: Create additional nav links for admin pages.
//
// # Task 12: Have a Cron job for orphaned images on UploadThing.
//
// # Task 13: Have a Cron job for orphaned carts.
//
// # Task 14: Potentially have a cron job for orphaned orders.
// # Note in this app the order is created beforehand. However,
// # I have also seen orders being created in the DB AFTER a
// # successful payment (e.g., WDS at 2:54:00 - https://www.youtube.com/watch?v=iqrgggs0Qk0)
//
// # Task 15: Consider how you would go about changing this app so user's are NOT
// # required to sign up just to make a purchase. First outline the current flow,
// # and then feed it into Claude.
//
//
///////////////////////////////////////////////////////////////////////////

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

    const updatedOrder = await prisma.$transaction(async (tx) => {
      /* ======================
          Load the order
      ====================== */
      // Read inside the transaction so everything below sees one consistent snapshot of the order.

      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { orderItems: true }
      })

      if (!order) {
        throw new CustomError({
          code: codes.NOT_FOUND,
          message: 'Order not found.'
        })
      }

      /* ======================
          Already Paid?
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

        throw new CustomError({
          code: codes.CONFLICT,
          message: 'The order has already been paid.'
        })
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
        throw new CustomError({
          code: codes.BAD_REQUEST,
          message:
            `Payment mismatch for order ${orderId}: expected ` +
            `${expectedAmountInCents} usd, received ` +
            `${amountReceivedInCents} ${currency}.`
        })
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
        throw new CustomError({
          code: codes.CONFLICT,
          message: 'The order has already been paid.'
        })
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

      /* ======================
        Return Updated Order
      ====================== */
      ///////////////////////////////////////////////////////////////////////////
      //
      // Stripe and PayPal technically don't need the order back.
      // However, both Stripe and PayPal flows call sendPurchaseReceipt().
      //
      // The read happens INSIDE the transaction on purpose. If it throws, the
      // whole transaction rolls back (the order is NOT marked paid and stock
      // is NOT decremented), so reporting a failure is truthful. There is no
      // state where the order is paid but the caller got no data.
      //
      ///////////////////////////////////////////////////////////////////////////

      return tx.order.findUniqueOrThrow({
        where: { id: orderId },
        include: {
          orderItems: true,
          user: { select: { name: true, email: true } }
        }
      })
    })

    return {
      code: codes.UPDATED,
      data: updatedOrder ? serializeData(updatedOrder) : null,
      message: 'The order has been updated as paid.',
      success: true
    }
  } catch (err) {
    // Expected failures (not found, already paid, mismatch) keep their specific
    // code so the webhook route can decide whether Stripe should retry.
    // ⚠️ Anything unexpected becomes a 500-style failure, which makes Stripe retry later.

    if (err instanceof CustomError) {
      return {
        code: err.code,
        data: null,
        message: err.message,
        success: false
      }
    }

    console.error('updateOrderToPaid failed:', err)

    return {
      code: codes.INTERNAL_SERVER_ERROR,
      data: null,
      message: 'Internal Server Error.',
      success: false
    }
  }
}
