import Link from 'next/link'
import { AlertCircle, PackageSearch } from 'lucide-react'

import { getOrderById } from '@/server-functions'
import { getServerSessionOrThrow } from '@/server-utils'
import { formatId } from '@/utils/formatId'

import { Alert, Button, Page, PageContainer, Title } from '@/components'
import { OrderDetailsTable } from './components'
import { getStripeCheckout } from './getStripeCheckout'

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
  // # Then pass stripeInitFailed to OrderDetailsTable and render a message like
  // # "Card payment is temporarily unavailable. Please try again." in place of the Stripe form.
  let stripeInitFailed = false

  // This becomes true when checkout was completed, but the order isn't marked paid yet.
  let stripePaymentProcessing = false

  // ⚠️ Regarding this condition: order.userId === session.user.id
  // Only the owner gets a checkout session (an admin viewing the order does not).
  if (order && order.userId === session.user.id && order.paymentMethod === 'Stripe' && !order.isPaid) {
    try {
      // This returns StripeCheckout - not full Stripe checkout session:
      // type StripeCheckout = { status: 'ready'; clientSecret: string } | { status: 'processing' }
      // It can also potentially throw if the internal stripe.checkout.sessions.retrieve() fails
      // for a reason other than code === 'resource_missing'
      const checkout = await getStripeCheckout(order)

      if (checkout.status === 'ready') {
        stripeClientSecret = checkout.clientSecret
      } else {
        stripePaymentProcessing = true
      }
    } catch (err) {
      console.error('Stripe checkout initialization failed:', err)
      stripeInitFailed = true
    }
  }

  /* ======================
    renderOrderDetails()
  ====================== */

  // ! Temporary.................................................
  // # We need to pass these values into the table
  // # Once that's done, have this thread validate work:
  // # https://claude.ai/chat/8d275941-1b13-3a87-95fe-caaf20787b12

  void stripeInitFailed
  void stripePaymentProcessing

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
