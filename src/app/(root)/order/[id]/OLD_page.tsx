import Link from 'next/link'
import { AlertCircle, PackageSearch } from 'lucide-react'

import { stripe } from '@/lib/stripe'
import { getOrderById } from '@/server-functions'
import { getServerSessionOrThrow } from '@/server-utils'
import { formatId } from '@/utils/formatId'
import { SERVER_URL } from '@/lib/constants'

import { Alert, Button, Page, PageContainer, Title } from '@/components'
import { OrderDetailsTable } from './components'
import { getOrCreateStripeCustomer } from './getOrCreateStripeCustomer'

import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Order Details'
}

/* ========================================================================

======================================================================== */

export const instant = false

const OrderDetailsPage = async (props: {
  params: Promise<{
    id: string
  }>
}) => {
  const session = await getServerSessionOrThrow()
  const isAdmin = session?.user.role === 'ADMIN'

  const { id } = await props.params
  const { data: order, message } = await getOrderById(id)

  /* ======================
    stripeCheckoutSession 
  ====================== */

  let stripeClientSecret: string | null = null
  let stripeInitFailed = false
  // # Then pass stripeInitFailed to OrderDetailsTable and render a message like
  // # "Card payment is temporarily unavailable. Please try again." in place of the Stripe form.

  // Check if is not paid and using stripe
  if (order && order.paymentMethod === 'Stripe' && !order.isPaid) {
    try {
      // session.user.stripeCustomerId can be stale (e.g. the customer was created
      // earlier in this same auth session), so the helper reads the DB, which is
      // the source of truth. Although extremely unlikely, it's also possible that
      // the stripeCustomerId could change. It's best to just do a DB check every time.
      const stripeCustomerId = await getOrCreateStripeCustomer({
        stripe,
        userId: session.user.id
      })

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

      ///////////////////////////////////////////////////////////////////////////
      //
      // ! The underlying problem hasn't gone away
      // ! The Dashboard clutter was a symptom. Your page.tsx still creates a new Checkout Session
      // ! on every load, so the issue from that earlier conversation is hidden but not fixed:
      //
      // ! Open the order in two tabs and you get two separate sessions.
      // ! Pay in both and you get two successful PaymentIntents. The first marks the order paid,
      // ! and the second hits your CONFLICT branch. The webhook returns 200, and the customer is
      // ! charged twice with nothing flagging it.
      //
      // ! It's the same double-charge scenario as before, just no longer visible as incomplete rows.
      //
      // Be careful creating the session during page render.
      // This is the biggest one. Creating a session inside a server component means every render
      // (refresh, revisit, prefetch, or React re-render) can create a new session, which is a write
      // with side effects. Better options:
      //
      //   - Store stripeCheckoutSessionId on the order. On visit, retrieve it and reuse it if status === 'open'. Create a new one only if it's missing or expired.
      //   - Or move creation into a Server Action or route handler triggered by user intent.
      //   - At minimum, pass an idempotency key so repeated calls return the same session.
      //
      // # The other concern here if we are storing the checkout session id, is that we need to
      // # account for the expiration of the session. In other words, if the session is expired, then
      // # we want to be able to create a new session and not get stuck with the old one.
      //
      ///////////////////////////////////////////////////////////////////////////

      // Note: a value like 1.15 can't be represented exactly in binary.
      // When you multiply it by 100 you end up with: 114.99999999999999.
      // The fix: round after multiplying.

      // # Since this is such a crucial point in the flow, we could
      // # double-check totalPrice

      const priceInCents = Math.round(Number(order.totalPrice) * 100)
      // # For example: (Stripe's minimum charge for USD is 50 cents.)
      // # if (!Number.isInteger(priceInCents) || priceInCents < 50) {
      // #   throw new Error('Invalid order total')
      // # }

      const itemSummary = order.orderItems.map((item) => `${item.qty} × ${item.name}`).join(', ')

      // https://docs.stripe.com/api/checkout/sessions
      const stripeCheckoutSession = await stripe.checkout.sessions.create({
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
          userId: session.user.id,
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
      })

      stripeClientSecret = stripeCheckoutSession.client_secret
    } catch (error) {
      console.error('Stripe checkout initialization failed:', error)
      stripeInitFailed = true
      void stripeInitFailed // ! Temporary.................................................
    }
  }

  /* ======================
    renderOrderDetails()
  ====================== */

  const renderOrderDetails = () => {
    // Technically, this could be becasue 'NOT_FOUND', 'FORBIDDEN', 'INTERNAL_SERVER_ERROR', etc.
    // In the case of 'FORBIDDEN', it's better to be opaque so you don't expose that there's an
    // actual order for the given id.
    // Alternatively, one could have used notFound() from next/navigation just after
    // getOrderById(). I prefer handling all cases in the same page.

    if (!order) {
      return (
        <Alert
          className={`mx-auto mt-12 mb-6 w-fit max-w-200 min-w-[min(--spacing(150),100%)] items-center`}
          leftSection={<AlertCircle className='size-6' />}
          rightSection={
            <Button asChild size='xs' variant='destructive' leftSection={<PackageSearch />}>
              <Link href={`/user/orders`}>View Orders</Link>
            </Button>
          }
          variant='destructive'
        >
          {/* The message is ALWAYS assumed to be public by the server.
          If you want to obscure details, then do it at the server-level.
          For example, !isAuthorized simply gets 'Resource not found.' and
          a code of 'NOT_FOUND', rather than 'FORBIDDEN' */}
          {message}
        </Alert>
      )
    }

    return (
      <OrderDetailsTable
        order={order}
        stripeClientSecret={stripeClientSecret}
        // Note: 'sb' in an identifier for sandbox accounts.
        paypalClientId={process.env.PAYPAL_CLIENT_ID || 'sb'}
        isAdmin={isAdmin}
      />
    )
  }

  /* ======================
          return
  ====================== */

  return (
    <Page>
      <PageContainer>
        <Title
          as='h2'
          style={{
            //  marginBottom: 50,
            textAlign: 'center'
          }}
        >
          ORDER DETAILS
        </Title>

        <h2
          className='text-primary mt-2 text-center text-xl font-medium uppercase'
          style={{
            marginBottom: 50
          }}
        >
          Order: <span className='font-mono'>{formatId(id)}</span>
        </h2>

        {renderOrderDetails()}
      </PageContainer>
    </Page>
  )
}

export default OrderDetailsPage

///////////////////////////////////////////////////////////////////////////
//
// # Todo: store the PaymentIntent id on the order
//
//  This is actually problematic!
//
// A new PaymentIntent is created on every render
// Every page load, refresh, or revalidation creates another PaymentIntent for the same order.
// Besides piling up abandoned intents in your Stripe dashboard, there's a real money problem.
// If someone opens the order in two tabs and pays in both, two charges succeed. The first marks
// the order paid. The second hits CONFLICT in your action, the route returns 200, and the customer
// is charged twice with nothing in your system to flag it.
//
// The fix is to store the PaymentIntent id on the order (e.g. a paymentIntentId column) and reuse it:
//
// let paymentIntent: Stripe.PaymentIntent
//
// if (order.paymentIntentId) {
//   paymentIntent = await stripe.paymentIntents.retrieve(order.paymentIntentId)
// } else {
//   paymentIntent = await stripe.paymentIntents.create({
//     amount: Math.round(Number(order.totalPrice) * 100),
//     currency: 'usd',
//     metadata: { orderId: order.id }
//   })
//   await prisma.order.update({
//     where: { id: order.id },
//     data: { paymentIntentId: paymentIntent.id }
//   })
// }
//
///////////////////////////////////////////////////////////////////////////
