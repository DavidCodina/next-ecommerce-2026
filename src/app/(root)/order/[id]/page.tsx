import Link from 'next/link'
import { AlertCircle, PackageSearch } from 'lucide-react'

import { getOrderById } from '@/server-functions'
import { getServerSessionOrThrow } from '@/server-utils'
import { formatId } from '@/utils/formatId'

import { Alert, Button, Page, PageContainer, Title } from '@/components'
import { OrderDetailsTable } from './components'
import { getOrCreateStripeCheckoutSession } from './getOrCreateStripeCheckoutSession'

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

  const { id } = await props.params
  const { data: order, message } = await getOrderById(id)

  const isAdmin = session?.user.role === 'ADMIN'
  const isOwner = order?.userId === session.user.id

  /* ======================
    stripeCheckoutSession 
  ====================== */

  let stripeClientSecret: string | null = null
  let stripeInitializationFailed = false
  let stripePaymentIsPending = false

  // ⚠️ Regarding isOwner: an admin viewing the order does not need a checkout session.
  if (order && isOwner && order.paymentMethod === 'Stripe' && !order.isPaid) {
    try {
      ///////////////////////////////////////////////////////////////////////////
      //
      // This returns StripeCheckout - not full Stripe checkout session:
      // type StripeCheckout = { status: 'ready'; clientSecret: string } | { status: 'processing' }
      // It can also potentially throw if the internal stripe.checkout.sessions.retrieve() fails
      // for a reason other than code === 'resource_missing'
      //
      // Note: Plenty of solid production systems just create a fresh session each time and let the old ones expire.
      // That was the approach used by the original Traversy Media eCommerce tutorial. It's tolerable but sloppy.
      // Unused sessions cost nothing, expire on their own, and don't create a PaymentIntent until the customer submits.
      // This version instead uses an order.stripeCheckoutSessionId to maximize session reusability.
      //
      // In fact, Stripe says this:
      //
      //    https://docs.stripe.com/api/checkout/sessions
      //    "We recommend creating a new Session each time your customer attempts to pay."
      //
      // However, Stripe's sentence is about each payment attempt. It doesn't say a page render counts as an attempt.
      // A customer who reloads the order page hasn't attempted anything new, so reusing an open session fits that
      // wording as well as creating a new one does.
      //
      ///////////////////////////////////////////////////////////////////////////

      const stripeCheckoutSession = await getOrCreateStripeCheckoutSession(order)

      stripeClientSecret = stripeCheckoutSession.client_secret

      if (stripeCheckoutSession.status === 'complete') {
        const paymentIntent = stripeCheckoutSession.payment_intent

        const paymentFailed =
          paymentIntent !== null &&
          typeof paymentIntent === 'object' &&
          (paymentIntent?.status === 'requires_payment_method' || paymentIntent?.status === 'canceled')

        if (!paymentFailed) {
          stripePaymentIsPending = true
        }
      }
    } catch (err) {
      console.error('Stripe checkout initialization failed:', err)
      stripeInitializationFailed = true
    }
  }

  /* ======================
    renderOrderDetails()
  ====================== */

  const renderOrderDetails = () => {
    // Technically, this could be becasue 'NOT_FOUND', 'FORBIDDEN', 'INTERNAL_SERVER_ERROR', etc.
    // In the case of 'FORBIDDEN', it's better to be opaque so you don't expose that there's an
    // actual order for the given id.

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

        isAdmin={isAdmin}
        isOwner={isOwner}

        stripeClientSecret={stripeClientSecret}
        stripePaymentIsPending={stripePaymentIsPending}
        stripeInitializationFailed={stripeInitializationFailed}

        // Note: 'sb' in an identifier for sandbox accounts.
        paypalClientId={process.env.PAYPAL_CLIENT_ID || 'sb'}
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
