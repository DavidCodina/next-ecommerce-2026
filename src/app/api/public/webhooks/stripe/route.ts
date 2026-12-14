import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'

import { updateOrderToPaid } from '@/server-functions'
import { codes } from '@/utils'
import { sendPurchaseReceipt } from '@/lib/email'
import type { PaymentResult, ShippingAddress } from '@/types'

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
    return NextResponse.json({ message: 'Invalid signature' }, { status: 400 })
  }

  /* ======================
      Event Filtering
  ====================== */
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
  // ✅ Changed: The webhook configuration on the Stripe dashboard should now list
  // checkout.session.completed and checkout.session.async_payment_succeeded
  // (it used to be limited to charge.succeeded).

  // ❌ Removed:
  // ! if (event.type !== 'charge.succeeded') {
  // !   return NextResponse.json({
  // !     message: 'Event ignored (not charge.succeeded).'
  // !   })
  // ! }
  // ! const charge = event.data.object

  // ✅ Changed: new event filter
  if (event.type !== 'checkout.session.completed' && event.type !== 'checkout.session.async_payment_succeeded') {
    return NextResponse.json({
      message: 'Event ignored (not a checkout.session success event).'
    })
  }

  // ✅ Changed: the event object is now a Checkout Session (was a Charge)
  const session = event.data.object

  // ✅ Changed: new check. Delayed payment method: the money hasn't arrived yet.
  // A checkout.session.async_payment_succeeded event will follow.
  if (session.payment_status !== 'paid') {
    return NextResponse.json({ message: 'Session not paid yet.' })
  }

  /* ======================
      Extract Order Info
  ====================== */
  // ✅ Changed: The orderId comes from session.metadata (was charge.metadata). This is
  // trustworthy ONLY because the event is signed AND because you set the metadata
  // server-side when creating the Checkout Session (was PaymentIntent). Never let the
  // client supply it. Even so, we don't take the metadata on faith: the action
  // below re-checks the amount and currency against what's in your database.

  // ❌ Removed: const orderId = charge.metadata?.orderId
  // ✅ Changed: reads from session.metadata
  const orderId = session.metadata?.orderId

  if (!orderId) {
    // Not one of our orders (or misconfigured). Retrying can't fix this,
    // so acknowledge with 200 and log it.
    // ❌ Removed: console.error(`charge.succeeded without orderId metadata: ${charge.id}`)
    // ✅ Changed: logs the event type and session id
    console.error(`${event.type} without orderId metadata: ${session.id}`)
    return NextResponse.json({ message: 'No orderId in metadata.' })
  }

  // ✅ Changed: new guard. amount_total is typed as number | null on a Checkout Session.
  if (session.amount_total === null) {
    console.error(`Checkout session ${session.id} has no amount_total.`)
    return NextResponse.json({ message: 'No amount_total on session.' })
  }
  // ! const orderId = charge.metadata?.orderId

  // ! if (!orderId) {
  // !   console.error(`charge.succeeded without orderId metadata: ${charge.id}`)
  // !   return NextResponse.json({ message: 'No orderId in metadata.' })
  // ! }

  /* ======================
      Mark Order As Paid
  ====================== */
  // We pass the amount and currency Stripe actually collected. The action
  // compares them against the order total inside a DB transaction, so a
  // cheap payment can't be used to mark an expensive order as paid, even
  // if the metadata were somehow pointed at the wrong order.

  // ! The receipt email may come out empty. The handler reads charge.billing_details.email ?? ''.
  // ! With Checkout, the email is collected by ContactDetailsElement and lives on session.customer_details.email.
  // ! I'm not sure whether it is also copied to the charge's billing details, so test this.
  // ! If it isn't, emailAddress will be '' in the stored paymentResult and in the receipt.

  // ✅ Changed: new variable. session.payment_intent is a string id unless expanded.
  const paymentIntentId =
    typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id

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
