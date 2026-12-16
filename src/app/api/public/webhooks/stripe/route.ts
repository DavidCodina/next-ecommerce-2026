import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'

import { prisma } from '@/lib/db/prisma'
import { updateOrderToPaid } from '@/server-functions'
import { codes } from '@/utils'
import { sendPurchaseReceipt } from '@/lib/email'
import type { PaymentResult, ShippingAddress } from '@/types'

// ! Adaptive Pricing is still untested. Your test almost certainly paid in USD from the US,
// ! so amount_total and currency matched your order. If Adaptive Pricing is enabled on your
// ! account, a customer in another country could be charged in their local currency.
// ! Then amount_total and currency would be in that currency, and updateOrderToPaid
// ! would reject the payment as a mismatch. The webhook would return 200 and only log it,
// ! so the order would stay unpaid even though the customer was charged.
// ! Check the setting in your Stripe Dashboard. If it's on, either turn it off or make
// ! the amount check handle it. I haven't confirmed exactly how Stripe reports those fields in that case.

///////////////////////////////////////////////////////////////////////////
//
// Test Webhooks Locally:
//
//   https://docs.stripe.com/stripe-apps/events#test-locally
//   https://docs.stripe.com/cli
//
// Getting Webhook working locally:// Use the Stripe CLI local listener. It's the easiest option, it doesn't need ngrok,
// and it runs alongside the Vercel endpoint without conflict.
//
// The Vercel endpoint is a webhook destination registered in the Dashboard. Stripe calls it from the cloud.
// The CLI listener is separate: it opens a connection from your machine to Stripe and forwards events to localhost.
// It doesn't touch your dashboard destinations at all. So when a checkout completes, Stripe will deliver to Vercel
// (if that session was created against your sandbox) and also stream to your CLI.
//
// See also WDS at -11:24
// https://master.dev/tutorials/webdevsimplified/stripe-basic-setup/
//
//   sudo npm i -g @stripe/cli@latest
//
// Then in a separate Terminal do:
//
//   stripe login
//
//   # stripe listen opens the connection and forwards events to your app.
//
//   stripe listen --forward-to localhost:3000/api/public/webhooks/stripe --events checkout.session.completed,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed
//
///////////////////////////////////////////////////////////////////////////

/* ========================================================================

======================================================================== */
// This route is intentionally public (Stripe can't log in), but that is not
// a security hole. Anyone can POST to it, yet nothing happens unless the
// request carries a valid signature that only Stripe (and you) can produce.

// ⚠️ For production make permanent failures louder than a console.error() (i.e., Sentry).

export async function POST(req: NextRequest) {
  /* ======================
    Config Sanity Check
  ====================== */

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET

  if (!webhookSecret) {
    console.error('STRIPE_WEBHOOK_SECRET is not set.')
    return NextResponse.json({ message: 'Webhook is not configured.' }, { status: 500 })
  }

  /* ======================
      Signature header
  ====================== */
  // No signature header = not from Stripe. Reject immediately.

  const signature = req.headers.get('stripe-signature')

  if (!signature) {
    console.error('Missing stripe-signature header.')
    return NextResponse.json({ message: 'Missing stripe-signature header.' }, { status: 400 })
  }

  /* ======================
        Verify Event
  ====================== */
  ///////////////////////////////////////////////////////////////////////////
  //
  // THIS is the security boundary. constructEvent() computes an HMAC of the
  // RAW request body using your webhook secret and compares it to the
  // signature header. An attacker can't forge a valid signature without the
  // secret, so they can't fake a "checkout.session.completed" event, and they can't
  // tamper with the payload (amount, orderId, etc.) without invalidating it.
  //
  // - We must use req.text() (the raw body). Parsing JSON first and
  //   re-serializing would change the bytes and break verification.
  // - constructEvent() also rejects events whose timestamp is outside
  //   Stripe's tolerance window (5 min by default), which blocks replays
  //   of old captured requests.
  // - It throws on failure, so we catch it and return a clean 400.
  //
  ///////////////////////////////////////////////////////////////////////////

  let event: Stripe.Event

  try {
    event = Stripe.webhooks.constructEvent(
      await req.text(), // Payload
      signature, // Header - proves the event came from Stripe and wasn't tampered with.
      webhookSecret // Secret
    )
  } catch {
    console.error('Invalid signature')
    return NextResponse.json({ message: 'Invalid signature' }, { status: 400 })
  }

  /* ======================
      Event Filtering
  ====================== */
  ///////////////////////////////////////////////////////////////////////////
  //
  // Anything past this point is a genuine, untampered Stripe event.
  //
  //   - checkout.session.completed: fires when the customer completes checkout.
  //     For cards, payment_status is 'paid' at this point.
  //
  //   - checkout.session.async_payment_succeeded: for delayed payment methods
  //     (e.g., bank debits), "completed" fires with payment_status 'unpaid' and
  //     this event follows later once the money actually arrives.
  //
  // Everything else gets a 200 so Stripe doesn't keep retrying events we
  // intentionally ignore.
  //
  // At 4:45: https://www.youtube.com/watch?v=EaX444Fe2Tk&list=PLy1nL-pvL2M4bDg02XQr_Y68h4um-vLk3&index=3
  // There are a couple of additional events you'll need to listen for when handling payment methods with
  // delayed notifications. There are some payment methods wherethe funds won't be immediately available
  // when the customer completes checkout. You'll want to delay fulfilling that orer until you've been
  // notified that the payment was successful. Delayed notification payment methods include Bacs Direct Debit,
  // Billeto, pre-authorized Canadian debits, Doxo, SEPA Direct Debit and Sofort.
  //
  // If such a payment method is used, it will first be in a state of 'checkout.session.completed' and not paid.
  // Then later another webhook request will be sent with 'checkout.session.async_payment_succeeded' and paid.
  //
  ///////////////////////////////////////////////////////////////////////////

  if (
    event.type !== 'checkout.session.completed' &&
    event.type !== 'checkout.session.async_payment_succeeded' &&
    event.type !== 'checkout.session.async_payment_failed'
  ) {
    return NextResponse.json({
      message: 'Event ignored.'
    })
  }

  const session = event.data.object

  /* ======================
      Extract Order Info
  ====================== */
  // The orderId comes from session.metadata (was charge.metadata). This is
  // trustworthy ONLY because the event is signed AND because you set the metadata
  // server-side when creating the Checkout Session (was PaymentIntent). Never let the
  // client supply it. Even so, we don't take the metadata on faith: the action
  // below re-checks the amount and currency against what's in your database.

  const orderId = session.metadata?.orderId

  if (!orderId) {
    console.error(`${event.type} without orderId metadata: ${session.id}`)
    return NextResponse.json({ message: 'No orderId in metadata.' })
  }

  if (session.amount_total === null) {
    console.error(`Checkout session ${session.id} has no amount_total.`)
    return NextResponse.json({ message: 'No amount_total on session.' })
  }

  const paymentIntentId =
    typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id

  /* ======================
    Case: PENDING or FAILED
  ====================== */

  const isFailure = event.type === 'checkout.session.async_payment_failed'

  // Check for 'unpaid' rather than !== 'paid'.
  // This allows 'no_payment_required' to continue to fulfillment.
  if (isFailure || session.payment_status === 'unpaid') {
    const paymentId = paymentIntentId ?? session.id

    // 'PENDING' is inferred from 'unpaid' but !isFailure.
    const status = isFailure ? 'FAILED' : 'PENDING'

    try {
      // Read the current state first
      const order = await prisma.order.findUnique({
        where: { id: orderId },
        select: { paymentResult: true }
      })

      // A missing order needs a human, not a retry.
      if (!order) {
        console.error(`Stripe Webhook: Order ${orderId} not found for session ${session.id}.`)
        // Do not add { status: 500 } here? That tells Stripe to retry,
        // and retrying won't bring back a missing order.
        return NextResponse.json({ message: 'Order not found.' })
      }

      const previousPaymentResult = order.paymentResult

      // Ignore duplicate or late events for a payment that already failed.
      if (previousPaymentResult?.id === paymentId && previousPaymentResult.status === 'FAILED') {
        return NextResponse.json({ message: 'Failure already recorded.' })
      }

      const { count } = await prisma.order.updateMany({
        where: { id: orderId, isPaid: false }, // Never overwrite a paid order
        data: {
          paymentResult: {
            id: paymentId,
            status, // 'PENDING' | 'FAILED'
            emailAddress: session.customer_details?.email ?? '',
            pricePaid: '0.00'
          }
        }
      })

      ///////////////////////////////////////////////////////////////////////////
      //
      // Ideally, we also want to tell the customer about a failed payment.
      // Otherwise, the user may be left in the dark as to the outcome of the transaction.
      //
      ///////////////////////////////////////////////////////////////////////////

      const email = session.customer_details?.email

      if (isFailure && count > 0) {
        if (email) {
          try {
            // Todo: await sendPaymentFailureEmail({ email, orderId })
          } catch (err) {
            console.error(`sendPaymentFailureEmail() failed for order ${orderId}.`, err)
          }
        } else {
          console.error(`No email on session ${session.id}, so no failure email was sent.`)
        }
      }
    } catch (err) {
      console.error(`Stripe Webhook: Failed to save ${status} for order ${orderId}.`, err) // ✅
      return NextResponse.json({ message: 'Database error.' }, { status: 500 }) // ✅ Stripe will retry
    }

    ///////////////////////////////////////////////////////////////////////////
    //
    // If the event.type was 'checkout.session.async_payment_failed', we've handled everything
    // (i.e., updated DB and send email) and can respond back to Stripe with the inferred 200 status.
    //
    // If the session.payment_status was 'unpaid', this generally implies a delayed payment method,
    // and we've also updated the DB order accordingly. In this case, 'unpaid' flow generally works
    // like this:
    //
    //   1. The customer finishes checkout, and Stripe sends checkout.session.completed with payment_status: 'unpaid'.
    //
    //   2. This route.ts returns 200 (here!). There's nothing to fulfill yet.
    //
    //   3. Days later, the money clears, and Stripe sends a new event,
    //      checkout.session.async_payment_succeeded, with payment_status: 'paid'.
    //
    //   4. That passes both of the checks, and the order gets fulfilled.
    //
    ///////////////////////////////////////////////////////////////////////////
    return NextResponse.json({ message: `Payment ${status.toLowerCase()}.` }) // ✅
  }

  /* ======================
      Case: Not Paid
  ====================== */

  // // The order in the DB needs to be updated to be aware of pending payments.
  // if (session.payment_status !== 'paid') {
  //   // Subcase: Delayed Payment Method (i.e., completed but not paid).
  //   if (event.type === 'checkout.session.completed') {
  //     try {
  //       await prisma.order.update({
  //         where: { id: orderId },
  //         data: {
  //           paymentResult: {
  //             id: paymentIntentId ?? session.id,
  //             status: 'PENDING',
  //             emailAddress: session.customer_details?.email ?? '',
  //             pricePaid: ''
  //           }
  //         }
  //       })
  //     } catch (err) {
  //       console.error(
  //         `Stripe Webhook: Failed to update paymentResult to 'PENDING' for delayed/async payment method.`,
  //         err
  //       )
  //     }
  //   }

  //   // Do NOT log an error here. This case is expected for some payment methods.
  //   return NextResponse.json({ message: 'Session not paid yet.' })
  // }

  /* ======================
      Mark Order As Paid
  ====================== */
  // # Technically, this is updating the order to isPaid:true and decrementing
  // # the stock. This is often referred to as "fulfilling the order". Semantically,
  // # updateOrderToPaid is not quite right.

  // We pass the amount and currency Stripe actually collected. The action
  // compares them against the order total inside a DB transaction, so a
  // cheap payment can't be used to mark an expensive order as paid, even
  // if the metadata were somehow pointed at the wrong order.

  const paymentResult: PaymentResult = {
    // Falls back to the session id if there's no PaymentIntent.
    id: paymentIntentId ?? session.id,
    status: 'COMPLETED',
    // The email is collected by ContactDetailsElement and lives on customer_details
    emailAddress: session.customer_details?.email ?? '',
    // No need for Math.round() here.
    pricePaid: (session.amount_total / 100).toFixed(2)
  }

  const result = await updateOrderToPaid({
    orderId,
    amountReceivedInCents: session.amount_total,
    currency: session.currency ?? '',
    paymentResult: paymentResult
  })

  /* ======================
    sendPurchaseReceipt()
  ====================== */
  // This is more of a side effect, so don't respond with an
  // error to Stripe if this fails - ❌ { status: 4xx | 5xx }
  // On the other hand, it's still important to log it.

  const updatedOrder = result.data

  if (result.success) {
    if (updatedOrder) {
      try {
        await sendPurchaseReceipt({
          order: {
            ...updatedOrder,
            shippingAddress: updatedOrder.shippingAddress as ShippingAddress,
            paymentResult: updatedOrder.paymentResult as PaymentResult
          }
        })
      } catch (err) {
        console.error('sendPurchaseReceipt() failed within Stripe webhook.', err)
      }
    } else {
      console.error(
        `Stripe Webhook API Route: Order ${orderId} was marked paid but no order data was returned from updateOrderToPaid(), so the email receipt was not sent.`
      )
    }
  }

  /* ======================
  Response (Back to Stripe)
  ====================== */
  ///////////////////////////////////////////////////////////////////////////
  //
  // The status code tells Stripe whether to retry:
  //
  //   - Success, or already paid (duplicate delivery) -> 200, we're done.
  //     Duplicates are safe because the action's paid-transition is atomic.
  //   - Transient failure (DB error)                  -> 500, Stripe retries.
  //   - Permanent failure (order missing, amount mismatch) -> 200 + log.
  //     Retrying won't fix it, and it needs a human to look at it.
  //
  ///////////////////////////////////////////////////////////////////////////

  // If there's a conflict
  if (result.success || result.code === codes.CONFLICT) {
    return NextResponse.json({ message: result.message })
  }

  // Stripe retries when you return a 500. In fact it retries on any non-2xx response, not just 5xx.
  // https://docs.stripe.com/webhooks.
  // In live mode, Stripe attempts delivery for up to three days with exponential backoff. Events created in a sandbox are retried three times over a few hours.
  if (result.code === codes.INTERNAL_SERVER_ERROR) {
    return NextResponse.json({ message: result.message }, { status: 500 })
  }

  ///////////////////////////////////////////////////////////////////////////
  //
  // When would this happen? Suppose updateOrderToPaid() triggered either of these:
  //
  //   if (!order) {  throw new CustomError({ code: codes.NOT_FOUND, message: 'Order not found.' }) }
  //
  //   if (amountReceivedInCents !== expectedAmountInCents || currency.toLowerCase() !== 'usd') {
  //     throw new CustomError({
  //       code: codes.BAD_REQUEST,
  //       message: '...'
  //     })
  //   }
  //
  // In such cases, it makes no sense for Stripe to retry.
  //
  ///////////////////////////////////////////////////////////////////////////

  console.error(`Webhook could not apply checkout session ${session.id} to order ${orderId}: ${result.message}`)
  return NextResponse.json({ message: result.message })
}
