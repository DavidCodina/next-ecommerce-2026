import { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { getOrderById } from '@/actions'
import { getServerSessionOrThrow } from '@/server-utils'
import Stripe from 'stripe'

import { formatId } from '@/utils/formatId'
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
  // # Should  await stripe.paymentIntents.create() be wrapped in a try/catch?

  let stripeClientSecret: string | null = null

  // Check if is not paid and using stripe
  if (order.paymentMethod === 'Stripe' && !order.isPaid) {
    // Init stripe instance
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY as string)

    // Create payment intent:
    // https://docs.stripe.com/api/payment_intents
    const paymentIntent = await stripe.paymentIntents.create({
      // Note: a value like 1.15 can't be represented exactly in binary.
      // When you multiply it by 100 you end up with: 114.99999999999999.
      // The fix: round after multiplying.
      amount: Math.round(Number(order.totalPrice) * 100),
      currency: 'USD',
      metadata: { orderId: order.id }
    })

    stripeClientSecret = paymentIntent.client_secret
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
