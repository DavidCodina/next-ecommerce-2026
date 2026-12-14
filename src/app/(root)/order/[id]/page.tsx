import { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { getOrderById } from '@/actions'
import { getServerSessionOrThrow } from '@/server-utils'
import Stripe from 'stripe'

import { formatId } from '@/utils/formatId'
import { SERVER_URL } from '@/lib/constants' // * New.....................
import { Page, PageContainer, Title } from '@/components'
import { OrderDetailsTable } from './components'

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
  const { id } = await props.params
  const { data: order } = await getOrderById(id)

  // # Brad does this. It works for now, but ultimately it may be better
  // # to handle this differently by outputting an <Alert /> here.
  if (!order) notFound()

  const session = await getServerSessionOrThrow()
  const isAdmin = session?.user.role === 'ADMIN'
  const isOwner = order.userId === session?.user.id

  // # Here the owner check doesn't hurt, but it should actually be in the
  // # getOrderById() action itself (i.e., make the check at the data access layer).
  // Redirect the user if they don't own the order
  if (!isAdmin && !isOwner) {
    return redirect('/forbidden')
  }

  const _shippingAddress = order.shippingAddress

  /* ======================

  ====================== */
  // # Should we use try/catch?

  let stripeClientSecret: string | null = null

  // Check if is not paid and using stripe
  if (order.paymentMethod === 'Stripe' && !order.isPaid) {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY as string)

    ///////////////////////////////////////////////////////////////////////////
    //
    // ⚠️ Create a Checkout Session instead of a PaymentIntent
    // This way of doing things is now deprecated:
    //
    //   const paymentIntent = await stripe.paymentIntents.create({
    //      amount: Math.round(Number(order.totalPrice) * 100),
    //      currency: 'usd',
    //      metadata: { orderId: order.id }
    //    })
    //
    //   stripeClientSecret = paymentIntent.client_secret
    //
    // Migration Guide: https://docs.stripe.com/payments/payment-element/migration-ewcs
    //
    ///////////////////////////////////////////////////////////////////////////

    // Note: a value like 1.15 can't be represented exactly in binary.
    // When you multiply it by 100 you end up with: 114.99999999999999.
    // The fix: round after multiplying.
    const priceInCents = Math.round(Number(order.totalPrice) * 100)

    const checkoutSession = await stripe.checkout.sessions.create({
      line_items: [
        {
          price_data: {
            currency: 'usd',
            product_data: { name: `Order ${order.id}` },

            unit_amount: priceInCents
          },
          quantity: 1
        }
      ],
      mode: 'payment',
      ui_mode: 'elements',
      // Previously passed as confirmParams.return_url in Form.tsx.
      // Checkout Sessions take it on the server instead.
      return_url: `${SERVER_URL}/order/${order.id}/stripe-payment-success?session_id={CHECKOUT_SESSION_ID}`,
      metadata: { orderId: order.id },
      // Also copy orderId onto the underlying PaymentIntent, so any existing
      // payment_intent.* webhook handlers that read metadata.orderId keep working.
      payment_intent_data: {
        metadata: { orderId: order.id }
      }
    })

    stripeClientSecret = checkoutSession.client_secret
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

        <OrderDetailsTable
          order={order}
          stripeClientSecret={stripeClientSecret}
          // Note: 'sb' in an identifier for sandbox accounts.
          paypalClientId={process.env.PAYPAL_CLIENT_ID || 'sb'}
          isAdmin={isAdmin}
        />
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
