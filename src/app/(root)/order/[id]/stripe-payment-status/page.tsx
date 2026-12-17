import Link from 'next/link'
import Stripe from 'stripe'
import { AlertCircle, Hourglass, CircleCheck, PackageSearch, PackageQuestionMark } from 'lucide-react'

import { getOrderById } from '@/actions'
import { Alert, Button, Page, PageContainer, Title } from '@/components'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY as string, {
  apiVersion: '2026-11-18.endive'
})

type Params = Promise<{ id: string }>
type SearchParams = Promise<{ session_id?: string }>

type PageProps = {
  params: Params
  searchParams: SearchParams
}

const alertBaseClasses = `
mx-auto my-6 items-center
w-fit min-w-[min(--spacing(150),100%)] max-w-200
`

/* ========================================================================

======================================================================== */
///////////////////////////////////////////////////////////////////////////
//
// You should now be able to go to the Stripe website Transactions dashboard here:
// https://dashboard.stripe.com/acct_1OxEcY2KoYCkp3cr/test/payments
// to see the transaction record.
//
///////////////////////////////////////////////////////////////////////////

export const instant = false

const PageStripePaymentStatus = async (props: PageProps) => {
  // # Add more validation for searchParams

  const { id } = await props.params
  const { session_id: sessionId } = await props.searchParams
  const { data: order } = await getOrderById(id)

  /* ======================
        Redirects
  ====================== */
  ///////////////////////////////////////////////////////////////////////////
  //
  // Initially, was doing this:
  //
  //   if (!sessionId) return redirect(`/order/${id}`)
  //
  //   if (!order) return notFound()
  //
  //   let checkoutSession: Stripe.Checkout.Session
  //
  //   try {
  //     checkoutSession = await stripe.checkout.sessions.retrieve(sessionId)
  //   } catch (err) {
  //     return notFound()
  //   }
  //
  //   if (!checkoutSession.metadata?.orderId || checkoutSession.metadata.orderId !== order.id.toString()) {
  //     return notFound()
  //   }
  //
  //   if (checkoutSession.status !== 'complete') {
  //     return redirect(`/order/${id}`)
  //   }
  //
  // That is the lazy approach. Even with a localized sibling not-found.tsx, we're
  // still going to it for three different cases! The user will likely end up
  // being confused and not really understand what went wrong. A better approach
  // is to handle each case here with specific UI.
  //
  ///////////////////////////////////////////////////////////////////////////

  // Retrieve checkout session.
  // retrieve() throws if the id is malformed or doesn't exist (e.g., someone edited the URL).
  let checkoutSession: Stripe.Checkout.Session | null = null

  try {
    if (typeof sessionId === 'string') {
      checkoutSession = await stripe.checkout.sessions.retrieve(sessionId, {
        // expand: ["line_items"]
      })
    }
  } catch (err) {
    // # Should this be an error logging case? In theory, anyone can go to this page with a
    // # fake session_id, which would then cause retrieve() to fail and trigger this block.
    console.error(err)
  }

  /* ======================
    renderPaymentStatus()
  ====================== */

  const renderPaymentStatus = () => {
    // If !order, then renderContent() will already have returned with <Alert />.
    // This is just to appease TypeScript within this function.
    if (!order || !checkoutSession) return null

    const isSuccess = checkoutSession.status === 'complete' && checkoutSession.payment_status === 'paid'
    const isFailure = !isSuccess && order.paymentStatus.status === 'FAILED'

    ///////////////////////////////////////////////////////////////////////////
    //
    // At this point, a 'complete' + 'unpaid' state often implies a pending payment.
    // However, it could also indicate a delayed payment method that has since failed.
    // Fortunately, we don't have to rely solely on checkoutSession.payment_status:
    //
    //   const isPending = !isFailure && checkoutSession.payment_status === 'unpaid'
    //
    // The Sripe webhook already updates the associated order.paymentStatus.status.
    // In practice, we should never even need to realy on the second || condition,
    // but it should get the same result.
    //
    ///////////////////////////////////////////////////////////////////////////

    const isPending =
      order.paymentStatus.status === 'PENDING' || (!isFailure && checkoutSession.payment_status === 'unpaid')

    // Place isSuccess first because it's the only condition that relies entirely on the Stripe checkoutSession.
    if (isSuccess) {
      return (
        <Alert
          leftSection={<CircleCheck className='size-6' />}

          rightSection={
            <Button asChild size='xs' variant='success'>
              <Link href={`/order/${id}`}>View Order</Link>
            </Button>
          }

          variant={'success'}
          className={alertBaseClasses}
        >
          Your payment was successful. We're processing your order.
        </Alert>
      )
    }

    // ⚠️ Note: At present there is no sendPaymentFailureEmail({ email, orderId }) in the Stripe webhook.
    if (isFailure) {
      return (
        <Alert
          leftSection={<AlertCircle className='size-6' />}

          rightSection={
            <Button asChild size='xs' variant='destructive'>
              <Link href={`/order/${id}`}>View Order</Link>
            </Button>
          }
          variant={'destructive'}
          className={alertBaseClasses}
        >
          The Payment was unsuccessful. Please check your email for further information.
        </Alert>
      )
    }

    if (isPending) {
      return (
        <Alert
          leftSection={<Hourglass className='size-6' />}
          rightSection={
            <Button asChild size='xs' variant='info'>
              <Link href={`/order/${id}`}>View Order</Link>
            </Button>
          }

          variant={'info'}
          className={alertBaseClasses}
        >
          We've received your order. Your payment is still processing, and we'll email you if it doesn't go through.
        </Alert>
      )
    }

    // This should never happen, but is still valid as a fallback.
    return (
      <Alert
        leftSection={<PackageQuestionMark className='size-6' />}

        rightSection={
          <Button asChild size='xs' variant='info'>
            <Link href={`/order/${id}`}>View Order</Link>
          </Button>
        }
        variant={'info'}
        className={alertBaseClasses}
      >
        Unable to determine the status of your order.
      </Alert>
    )
  }

  /* ======================
       renderContent()
  ====================== */

  const renderContent = () => {
    if (!order) {
      return (
        <Alert leftSection={<AlertCircle className='size-6' />} variant={'destructive'} className={alertBaseClasses}>
          Order Not Found
        </Alert>
      )
    }

    if (!sessionId) {
      return (
        <Alert
          leftSection={<AlertCircle className='size-6' />}
          rightSection={
            <Button asChild size='xs' variant='destructive'>
              <Link href={`/order/${id}`}>View Order</Link>
            </Button>
          }
          variant={'destructive'}
          className={alertBaseClasses}
        >
          The <code>session_id</code> was missing from the URL. Unable to determine the order status.
        </Alert>
      )
    }

    if (!checkoutSession) {
      return (
        <Alert leftSection={<AlertCircle className='size-6' />} variant={'destructive'} className={alertBaseClasses}>
          Unable to retrieve the checkoutSession from Stripe.
        </Alert>
      )
    }

    if (!checkoutSession.metadata?.orderId) {
      return (
        <Alert leftSection={<AlertCircle className='size-6' />} variant={'destructive'} className={alertBaseClasses}>
          The <code>orderId</code> was missing from the Stripe checkout session.
        </Alert>
      )
    }

    if (checkoutSession.metadata.orderId !== order.id) {
      return (
        <Alert leftSection={<AlertCircle className='size-6' />} variant={'destructive'} className={alertBaseClasses}>
          The Stripe checkout session <code>orderId</code> does not match the order's <code>id</code>.
        </Alert>
      )
    }

    if (checkoutSession.status !== 'complete') {
      return (
        <Alert
          leftSection={<AlertCircle className='size-6' />}

          variant={'destructive'}
          className={alertBaseClasses}
        >
          The Stripe checkout session <code>status</code> is not complete. Check back later.
          <Link href={`/order/${id}`}>View Order</Link>
        </Alert>
      )
    }

    // We could just append the logic from renderPaymentStatus()
    // here directly, but conceptually it makes sense to separate
    // them from the above failure UI.
    return renderPaymentStatus()
  }

  /* ======================
          return
  ====================== */
  // # This page is still pretty bare.
  // # What would we normally put here (i.e., reiterate an order summary)?

  return (
    <Page>
      <PageContainer>
        <Title
          className='text-5xl'
          as='h2'
          style={{
            marginBottom: 50,
            textAlign: 'center'
          }}
        >
          THANKS FOR YOUR PURCHASE
        </Title>

        <Button
          asChild
          className='mx-auto mb-12 flex w-fit'
          size='sm'

          leftSection={<PackageSearch />}
        >
          <Link href={`/order/${id}`}>View Your Order</Link>
        </Button>

        {renderContent()}
      </PageContainer>
    </Page>
  )
}

export default PageStripePaymentStatus
