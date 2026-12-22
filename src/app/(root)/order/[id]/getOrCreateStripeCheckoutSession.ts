import 'server-only'
import { stripe } from '@/lib/stripe'

import { prisma } from '@/lib/db/prisma'
import { getOrCreateStripeCustomer } from './getOrCreateStripeCustomer'
import { SERVER_URL } from '@/lib/constants'

import type Stripe from 'stripe'
import type { GetOrderByIdResolvedResponseData } from '@/server-functions/order/getOrderById'

type Order = NonNullable<GetOrderByIdResolvedResponseData>

// Don't reuse an open session that's about to expire, or it could die while the customer is typing.
const MIN_REUSE_SECONDS_LEFT = 30 * 60 // 30 minutes

// Returns null if Stripe no longer knows the ID (e.g. you switched API keys).
// Any other error is rethrown, so a network blip never leads to a second session.
const retrieveCheckoutSession = async (sessionId: string): Promise<Stripe.Response<Stripe.Checkout.Session> | null> => {
  try {
    const stripeCheckoutSession = await stripe.checkout.sessions.retrieve(
      sessionId,
      // Used to subsequently derive paymentIntent --> paymentFailed
      { expand: ['payment_intent'] }
    )

    return stripeCheckoutSession
  } catch (err) {
    if ((err as { code?: string }).code === 'resource_missing') {
      return null
    }
    throw err
  }
}

///////////////////////////////////////////////////////////////////////////
//
// Concurrent expire() calls can fail. Stripe returns an error when you expire a session
// that is already expired or not in an expirable state. If two tabs hit the mismatch path
// together, the second one throws and the user sees the "unavailable" state until they reload.
// This is rare, since totals shouldn't change, but a small wrapper fixes it.
//
// Stripe throws if you try to expire a session that is already expired. Suppose two tabs both load
// the page and both find the same unusable open session. Tab A expires it fine. Tab B's expire() then
// throws, even though the goal (session gone) is already achieved. The helper handles this in the
// catch by re-fetching the session:
//
//   - If it's expired, someone else already did the job, so it swallows the error and carries on.
//
//   - If it's anything else, it rethrows. The important case is complete: the customer just paid.
//     You must not create a second session then, so the error should stop things.
//
// When would this ever occur? Could this throw?
//
//   When: the session is open but can't be reused. That means the order total changed after the session
//   was created (for example an admin edit), the stored session was created with a different ui_mode
//   (say, from before you switched to elements), it has no client secret, or it's within 30 minutes
//   of expiring once you add change 1.
//
//   Can it throw: yes. After the helper's special case, it throws on network errors, or if the session
//   just completed. You don't need your own try/catch, because the page's catch turns any throw into
//   stripeInitializationFailed. That is the right outcome: show "unavailable" rather than create a second session.
//
///////////////////////////////////////////////////////////////////////////

const expireCheckoutSession = async (id: string) => {
  try {
    await stripe.checkout.sessions.expire(id)
  } catch (err) {
    const current = await retrieveCheckoutSession(id)
    if (current?.status !== 'expired') throw err // e.g. it just completed
  }
}

/* ========================================================================
                        getOrCreateStripeCheckoutSession()
======================================================================== */
///////////////////////////////////////////////////////////////////////////
//
// ⚠️ Create a Checkout Session instead of a PaymentIntent
// Stripe announced the Payment Element working with the Checkout Sessions
// API in May 2025 at its Sessions conference. It's best described as a
// recommendation rather than a hard switch. However, The Elements docs now
// say Stripe recommends the Checkout Sessions API with the Payment Element
//
// This way of doing things is now discouraged:
//
//   const paymentIntent = await stripe.paymentIntents.create({
//      amount: Math.round(Number(order.totalPrice) * 100),
//      currency: 'usd',
//      metadata: { orderId: order.id }
//    })
//
//   stripeClientSecret = paymentIntent.client_secret
//
/////////////////////////
//
// Stripe Timeline:
//
// 2019: Checkout Sessions already existed. Stripe's changelog has a November 2019 entry
// about it, so the API itself goes back at least that far. At that point it only powered
// Stripe's hosted, redirect-based page.
//
// Before 2025: If you wanted Elements or the Payment Element in your own UI, you created a
// PaymentIntent. The Checkout Sessions API had no way to drive Elements.
// The fact that Elements can now work in conjunction with the checkout sessions API is a new
// thing, as mentioned here at 8:00: https://www.youtube.com/watch?v=aW6AcSR1Oyg
// This webinar was on March 5, 2025, and at that time Elements + Checkout Sessions API was
// still just in Beta.
//
// February 2024: Embedded Checkout launched. It's Stripe's prebuilt payment form, which you
// embed directly in your site. You could now stay on your own page, but you couldn't customize
// the form with Elements.
//
// March 31, 2025: The custom value for ui_mode was added to Checkout Sessions, which let you
// integrate Elements with the Checkout Sessions API. It manages tax, discounts, shipping
// and currency conversion. Stripe's changelog also has a May 2025 entry announcing Elements
// with the Checkout Sessions API.
//
// React naming: The first React API was CheckoutProvider with a useCheckout hook.
// It has since been renamed. useCheckout is now deprecated in favor of useCheckoutElements.
// CheckoutElementsProvider matches the rename of the underlying method to initCheckoutElementsSdk().
//
// March 25, 2026: The ui_mode values were renamed in API version 2026-03-25.dahlia.
//
//   - custom became elements
//   - embedded became embedded_page
//   - hosted became hosted_page.
//
// Using the old values on that version fails.
//
/////////////////////////
//
// Migration Guide: https://docs.stripe.com/payments/payment-element/migration-ewcs
//
// Using checkout.sessions.creae() actually works a lot better than the old flow.
// The old version actually created the Dashboard transaction entry immediately,
// which could result in the piling up of abandoned intents. the new flow only
// creates a Stripe dashboard transaction when the customer submits payment.
//
// With Checkout Sessions, the PaymentIntent isn't created up front. The migration
// guide says each Checkout Session generates a PaymentIntent upon confirmation,
// which is when your customer clicks Purchase.
//
///////////////////////////////////////////////////////////////////////////

export const getOrCreateStripeCheckoutSession = async (
  order: Order
): Promise<{ status: 'ready'; clientSecret: string } | { status: 'processing'; clientSecret: null }> => {
  // # Since this is such a crucial point in the flow, we could double-check totalPrice
  // # For example: (Stripe's minimum charge for USD is 50 cents.)
  // # if (!Number.isInteger(priceInCents) || priceInCents < 50) {
  // #   throw new Error('Invalid order total')
  // # }

  // Note: a value like 1.15 can't be represented exactly in binary.
  // When you multiply it by 100 you end up with: 114.99999999999999.
  // The fix: round after multiplying.
  const priceInCents = Math.round(Number(order.totalPrice) * 100)

  const previousSessionId = order.stripeCheckoutSessionId

  /* ======================
  Step 1: Check For Existing Session.
  ====================== */

  if (previousSessionId) {
    const existingSession = await retrieveCheckoutSession(previousSessionId)

    // If the session is 'open', has the correct amount_total, and
    // the correct ui_mode,  then go ahead and use that session.
    if (existingSession && existingSession?.status === 'open') {
      const secondsLeft = existingSession.expires_at - Math.floor(Date.now() / 1000)

      if (
        existingSession.amount_total === priceInCents &&
        existingSession.ui_mode === 'elements' &&
        existingSession.client_secret &&
        secondsLeft > MIN_REUSE_SECONDS_LEFT
      ) {
        return { status: 'ready', clientSecret: existingSession.client_secret }
      }

      // Otherwise, expire the session?
      await expireCheckoutSession(existingSession.id)
    }

    // Block the creation of a new session, unless the payment behind it failed.
    // (e.g. async_payment_failed). Without this check the order could never be retried.
    // 'complete' implies that the customer finished checkout, not necessarily that the money arrived.
    if (existingSession && existingSession?.status === 'complete') {
      const paymentIntent = existingSession.payment_intent

      ///////////////////////////////////////////////////////////////////////////
      //
      // paymentIntent?.status can be:
      //
      //   'requires_payment_method' : The payment attempt failed. It means the PaymentIntent needs a new
      //                               payment method because it has none or the last attempt failed.
      //                               'requires_payment_method' on a completed session means the payment was
      //                               attempted and didn't go through, such as a delayed bank debit that bounced.
      //                               The context matters, because a brand new PaymentIntent can have this status too.
      //
      //   'canceled'                : It won't be paid. canceled isn't strictly a failed charge, but that PaymentIntent
      //                               can never be paid, so allowing a new session is right.
      //
      //   'processing'              : Still pending
      //
      //   'requires_action'         : The customer still has something to do (e.g. pay a voucher or verify a bank account), so it hasn't failed
      //
      //   'requires_capture'        : Funds are authorized and held, but you haven't captured (collected) them yet.
      //
      //   'requires_confirmation'   : A payment method is attached, but the payment hasn't been confirmed (submitted) yet.
      //
      //   'succeeded'               : Paid
      //
      ///////////////////////////////////////////////////////////////////////////

      const paymentFailed =
        paymentIntent !== null &&
        typeof paymentIntent === 'object' &&
        (paymentIntent?.status === 'requires_payment_method' || paymentIntent?.status === 'canceled')

      // If the payment hasn't failed, but is 'complete', then we can reasonably assume it's still processing.
      // In such cases, we DO NOT want to create a new session. Instead, pass back a status:'processing' to be
      // used in the consuming context.
      if (!paymentFailed) {
        return { status: 'processing', clientSecret: null }
      }
    }
  }

  /* ======================
  Step 2: Create New Session
  ====================== */
  ///////////////////////////////////////////////////////////////////////////
  //
  // When does this step get invoked?
  //
  //  1. If the existingSession?.status === 'complete' but it failed.
  //  2. If there never was a previousSessionId.
  //  3. If the existingSession?.status was neither 'open' nor 'complete' (i.e., it was 'expired').
  //  4. If the existingSession simply doesn't exist (i.e., the rare case of code === 'resource_missing')
  //  5. If the existingSession was 'open' but unusable (wrong amount or ui_mode, no client_secret,
  //     or less than MIN_REUSE_SECONDS_LEFT remaining). It was expired in Step 1, so we fall through here.
  //
  ///////////////////////////////////////////////////////////////////////////

  // session.user.stripeCustomerId can be stale (e.g. the customer was created
  // earlier in this same auth session), so the helper reads the DB, which is
  // the source of truth. Although extremely unlikely, it's also possible that
  // the stripeCustomerId could change. It's best to just do a DB check every time.
  const stripeCustomerId = await getOrCreateStripeCustomer({
    stripe,
    // Use the order's owner, NOT whoever is viewing the page (i.e., NOT session.user.id).
    userId: order.userId
  })

  // Sorted so that concurrent requests send identical parameters,
  // which Stripe requires when they share an idempotency key.
  const itemSummary = order.orderItems
    .map((item) => `${item.qty} × ${item.name}`)
    .sort()
    .join(', ')

  // https://docs.stripe.com/api/checkout/sessions
  const created = await stripe.checkout.sessions.create(
    {
      customer: stripeCustomerId,

      // Stripe treats customer and customer_email as mutually exclusive,
      // and passing both returns an error.
      // ❌ customer_email: '',

      ///////////////////////////////////////////////////////////////////////////
      //
      // How to restrict to cards: Dashboard (the intended way). Go to Settings →  Payments → Payment methods
      // and turn off everything except Cards. That changes your default payment method configuration,
      // which applies to all your Checkout Sessions.
      //
      // If you don't specify anything, Stripe uses dynamic payment methods: it takes whatever's enabled
      // in your Dashboard's payment method configuration and shows the ones eligible for the session's
      // currency, amount, mode, and customer location. Cards are on by default for new accounts.
      // Card-based wallets like Apple Pay and Google Pay appear automatically when the device supports
      // them, and other methods such as Link, Cash App Pay, or bank debits show up if you've enabled them.
      //
      ///////////////////////////////////////////////////////////////////////////

      // ❌ payment_method_types: ['card'],

      // billing_address_collection: "required",

      ///////////////////////////////////////////////////////////////////////////
      //
      // Should we itemize order.orderItms in line_items?
      //
      //   TL;DR: No.
      //
      //   Stripe charges the sum of the line items, so itemizing means the line items must add up to totalPrice.
      //   Since the totalPrice ALREADY includes shipping and tax, we'd have to add those as extra line items.
      //   Our database stays the source of truth either way, so itemizing mostly duplicates data into Stripe.
      //
      //   Itemizing adds risk too. Per-item rounding plus separate tax and shipping lines can drift from our
      //   stored totalPrice by a cent, and Stripe will charge the sum of the lines, not your total.
      //
      //   When itemizing is worth it
      //
      //     - You want Stripe-generated invoices (invoice_creation)
      //     - You plan to use Stripe Tax or Stripe-managed shipping rates or coupons
      //     - Your team reconciles orders from the Stripe dashboard rather than your own admin
      //
      // A cheap middle ground:
      //
      //  Keep one line item, but put a readable summary in the description so the dashboard isn't opaque:
      //
      //    const itemSummary = order.orderItems.map(item => `${item.qty} × ${item.name}`).join(', ')
      //
      ///////////////////////////////////////////////////////////////////////////

      line_items: [
        {
          price_data: {
            // # What happens if a user is purchasing from UK?
            currency: 'usd',
            product_data: {
              name: `Order ${order.id}`,
              // Stripe caps description length, so truncate defensively
              description: itemSummary.slice(0, 500)
            },
            unit_amount: priceInCents
          },
          // A single line item carrying the order total, with quantity: 1, is a standard
          // pattern when your own database is the source of truth for pricing, and the
          // price should awlays come from the server rather than the client. The tradeoff
          // is that Stripe's dashboard and receipts won't show itemized products. If you
          // want that, you can map your order items to line_items. If you don't, it's fine.
          quantity: 1
        }
      ],

      mode: 'payment',
      ui_mode: 'elements',
      // Stripe replaces CHECKOUT_SESSION_ID with the actual value.
      return_url: `${SERVER_URL}/order/${order.id}/stripe-payment-status?session_id={CHECKOUT_SESSION_ID}`,
      client_reference_id: order.id,
      metadata: {
        userId: order.userId, // Again, use the order's owner, NOT whoever is viewing the page (i.e., NOT session.user.id).
        orderId: order.id
      },

      // Also copy orderId onto the underlying PaymentIntent, so any existing
      // payment_intent.* webhook handlers that read metadata.orderId keep working.
      payment_intent_data: {
        description: `Order ${order.id}`,
        // receipt_email: session.user.email,
        metadata: {
          orderId: order.id
        }
      }

      ///////////////////////////////////////////////////////////////////////////
      //
      // ⚠️ You don't need success_url or cancel_url. With ui_mode: 'elements', the customer never leaves your
      // site to pay, so those two URLs don't apply. They're for hosted Checkout (the Stripe-hosted page),
      // where the customer is sent away and needs somewhere to come back to.
      //
      //   cancel_url: '',
      //   success_url: '',
      //
      ///////////////////////////////////////////////////////////////////////////

      // Custom Fields: https://www.youtube.com/watch?v=V9nzJXY19Hg&list=PLy1nL-pvL2M4bDg02XQr_Y68h4um-vLk3&index=20
      // custom_fields: [],

      // automatic_tax: { enabled: true }

      // Sessions last 24 hours by default. If you hold inventory or the order
      // is time-sensitive, shorten it (the minimum is 30 minutes):
      // expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
    },
    {
      // If two tabs are loading at once get the same session. The key changes
      // when the previous session is replaced or the price changes.
      idempotencyKey: `checkout:${order.id}:${priceInCents}:${previousSessionId ?? 'first'}`
    }
  )

  if (!created.client_secret) {
    throw new Error('Stripe returned no client secret.')
  }

  /* ======================
  Step 3: Save the ID, but only if nobody else changed it in the meantime.
  ====================== */

  const { count } = await prisma.order.updateMany({
    where: { id: order.id, stripeCheckoutSessionId: previousSessionId },
    data: { stripeCheckoutSessionId: created.id }
  })

  if (count === 0) {
    const latest = await prisma.order.findUnique({
      where: { id: order.id },
      select: { stripeCheckoutSessionId: true }
    })

    // Normally the other request saved this same session. If not, discard ours.
    if (latest?.stripeCheckoutSessionId !== created.id) {
      await expireCheckoutSession(created.id)
      throw new Error('Checkout session changed during initialization. Reload the page.')
    }
  }

  return { status: 'ready', clientSecret: created.client_secret }
}

/* Example of a stripe checkout session:

{
  id: 'cs_test_a0iJDgdbQ10qmiyHNvDsHaWNTmIC8k9GtDVxqBNGkddPSogpIMqp33IzPO',
  object: 'checkout.session',
  adaptive_pricing: { enabled: false },
  after_expiration: null,
  allow_promotion_codes: null,
  allowed_payment_method_types: null,
  amount_subtotal: 12499,
  amount_total: 12499,
  automatic_tax: {
    address_collection_precision: null,
    enabled: false,
    liability: null,
    provider: null,
    status: null
  },
  billing_address_collection: null,
  branding_settings: {
    background_color: '#ffffff',
    border_style: 'rounded',
    button_color: '#0074d4',
    display_name: 'DaveTek',
    font_family: 'default',
    icon: null,
    logo: null
  },
  cancel_url: null,
  client_reference_id: '41c3521d-171e-4bb2-b21a-54ec8cd0987d',
  client_secret: 'cs_test_a0iJDgdbQ10qmiyHNvDsHaWNTmIC8k9GtDVxqBNGkddPSogpIMqp33IzPO_secret_fidnandhYHdWcXxpYCc%2FJ2FgY2RwaXEnKSdwbEhqYWAnPydmcHZxamgneCUl',
  collected_information: {
    business_name: null,
    individual_name: null,
    shipping_details: null
  },
  consent: null,
  consent_collection: null,
  created: 1797876409,
  currency: 'usd',
  currency_conversion: null,
  custom_fields: [],
  custom_text: {
    after_submit: null,
    shipping_address: null,
    submit: null,
    terms_of_service_acceptance: null
  },
  customer: 'cus_Vp5ZC9bwJZxxJK',
  customer_account: null,
  customer_creation: null,
  customer_details: {
    address: null,
    business_name: null,
    email: 'codinadavid970@gmail.com',
    individual_name: null,
    name: null,
    phone: null,
    tax_exempt: 'none',
    tax_ids: null
  },
  customer_email: null,
  discounts: [],
  expires_at: 1797962809,
  integration_identifier: null,
  invoice: null,
  invoice_creation: {
    enabled: false,
    invoice_data: {
      account_tax_ids: null,
      custom_fields: null,
      description: null,
      footer: null,
      issuer: null,
      metadata: {},
      rendering_options: null
    }
  },
  livemode: false,
  locale: null,
  managed_payments: { enabled: false },
  marketing_attributions: null,
  metadata: {
    orderId: '41c3521d-171e-4bb2-b21a-54ec8cd0987d',
    userId: '633c98c4-b14c-4120-841e-979fd6a46e51'
  },
  mode: 'payment',
  origin_context: null,
  payment_intent: null,
  payment_link: null,
  payment_method_collection: 'if_required',
  payment_method_configuration_details: { id: 'pmc_1QYEFH2KoYCkp3crDwkVRe0d', parent: null },
  payment_method_options: { card: { request_three_d_secure: 'automatic' } },
  payment_method_types: [ 'card' ],
  payment_status: 'unpaid',
  permissions: null,
  phone_number_collection: { enabled: false },
  recovered_from: null,
  return_url: 'http://localhost:3000/order/41c3521d-171e-4bb2-b21a-54ec8cd0987d/stripe-payment-status?session_id={CHECKOUT_SESSION_ID}',
  saved_payment_method_options: {
    allow_redisplay_filters: [ 'always' ],
    payment_method_remove: 'disabled',
    payment_method_save: null
  },
  setup_intent: null,
  shipping_address_collection: null,
  shipping_cost: null,
  shipping_options: [],
  status: 'open',
  submit_type: null,
  subscription: null,
  success_url: null,
  total_details: { amount_discount: 0, amount_shipping: 0, amount_tax: 0 },
  ui_mode: 'elements',
  url: null,
  wallet_options: null
}
*/
