import Link from 'next/link'
import Stripe from 'stripe'
import {
  AlertCircle,
  Hourglass,
  CircleCheck,
  PackageSearch,
  // PackageQuestionMark,
  RotateCw
} from 'lucide-react'

import { reloadPage } from '@/server-utils'
import { getOrderById } from '@/server-functions'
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
// https://dashboard.stripe.com/abc123/test/payments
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
  Retrieve Checkout Session
  ====================== */

  let checkoutSession: Stripe.Checkout.Session | null = null
  let isUnknownSession = false

  if (typeof sessionId === 'string') {
    try {
      // retrieve() throws if the id is malformed or doesn't exist (e.g., someone edited the URL).
      checkoutSession = await stripe.checkout.sessions.retrieve(sessionId, {
        // expand: ["line_items"]
      })
    } catch (err) {
      isUnknownSession = err instanceof Stripe.errors.StripeInvalidRequestError && err.code === 'resource_missing'

      // The id doesn't exist in Stripe (e.g., someone edited the URL).
      if (!isUnknownSession) {
        // Anything else (outage, rate limit, network, bad API key) is a problem on our end or Stripe's.
        console.error('Failed to retrieve checkout session', { orderId: id, sessionId, err })
      }
    }
  }

  /* ======================
    renderPaymentStatus()
  ====================== */
  // # Todo: Refunds and cancellations. An old link can still show the success message
  // # for a refunded or canceled order. This only matters if your app supports those.

  const renderPaymentStatus = () => {
    // renderContent() has already handled these. This is just for TypeScript.
    if (!order || !checkoutSession) return null

    const { payment_status, payment_intent } = checkoutSession

    // The same id the webhook saves.
    const paymentId = (typeof payment_intent === 'string' ? payment_intent : payment_intent?.id) ?? checkoutSession.id

    const viewOrderButton = (variant: 'success' | 'destructive' | 'info') => (
      <Button asChild size='xs' variant={variant} leftSection={<PackageSearch />}>
        <Link href={`/order/${id}`}>View Order</Link>
      </Button>
    )

    const isPaid = order.isPaid
    // renderContent() guarantees that this session is 'complete', but we can still check here.
    // The order may have been paid through this session or another one.
    // Consequently, we should also check order.isPaid
    const isSuccess = (checkoutSession.status === 'complete' && payment_status !== 'unpaid') || isPaid

    ///////////////////////////////////////////////////////////////////////////
    //
    // Only report a failure that belongs to this session's payment.
    //
    // ⚠️ Stripe doesn't guarantee that the webhook arrives before or after the redirect.
    // However, for credit card payments, checkout.confirm() doesn't redirect until the
    // payment has succeeded, so that session is already complete + paid when the page loads.
    //
    // isFailure starts with !isSuccess, so for a successful card payment it short-circuits
    // to false, whatever the webhook has or hasn't done.
    // A card decline never gets here, because the customer stays on your form.
    //
    // Concerns of race conditions only matter with regard to delayed payments.
    // If the webhook hasn't run yet, the order has no order.paymentStatus.status of "FAILED",
    // so the page shows "still processing", which is correct at that moment.
    //
    // We do have reloadPage at our disposal, but causing the page to reload a few seconds later wouldn't make
    // any difference. The eventual success or failure of a delayed payment arrives days later.
    //
    ///////////////////////////////////////////////////////////////////////////

    const isFailure = !isSuccess && order.paymentStatus.status === 'FAILED' && order.paymentStatus.id === paymentId

    if (isSuccess) {
      return (
        <Alert
          leftSection={<CircleCheck className='size-6' />}
          rightSection={viewOrderButton('success')}
          variant='success'
          className={alertBaseClasses}
        >
          {payment_status === 'no_payment_required' ? 'Your order is confirmed.' : 'Your payment was successful.'}
        </Alert>
      )
    }

    if (isFailure) {
      return (
        <Alert
          leftSection={<AlertCircle className='size-6' />}
          rightSection={viewOrderButton('destructive')}
          variant='destructive'
          className={alertBaseClasses}
        >
          Your payment was unsuccessful. View your order for details.
        </Alert>
      )
    }

    // At this point, we know that the checkoutSession.status === 'complete' and there's no failure
    // associated to this session (as of yet). This means the order.paymentStatus.status is likely "PENDING",
    // or simply that the webhook hasn't completed yet. In either case, it's reasonable to indicate
    // that the order is "still processing".
    return (
      <Alert
        leftSection={<Hourglass className='size-6' />}
        rightSection={viewOrderButton('info')}
        variant='info'
        className={alertBaseClasses}
      >
        We've received your order. Your payment is still processing.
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
            <Button asChild size='xs' variant='destructive' leftSection={<PackageSearch />}>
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
        <Alert
          leftSection={<AlertCircle className='size-6' />}

          rightSection={
            isUnknownSession ? (
              <Button asChild size='xs' variant='destructive' leftSection={<PackageSearch />}>
                <Link href={`/order/${id}`}>View Order</Link>
              </Button>
            ) : (
              <form
                // eslint-disable-next-line
                action={reloadPage}
              >
                <Button leftSection={<RotateCw />} size='xs' type='submit' variant='destructive'>
                  Refresh
                </Button>
              </form>
            )
          }
          variant={'destructive'}
          className={alertBaseClasses}
        >
          {isUnknownSession
            ? 'There is no Stripe checkout session for the current session_id provided in the URL search parameters.'
            : "We couldn't confirm your payment just now. Please try again in a few minutes."}
        </Alert>
      )
    }

    if (!checkoutSession.metadata?.orderId) {
      return (
        <Alert
          leftSection={<AlertCircle className='size-6' />}
          rightSection={
            <Button asChild size='xs' variant='destructive' leftSection={<PackageSearch />}>
              <Link href={`/order/${id}`}>View Order</Link>
            </Button>
          }
          variant={'destructive'}
          className={alertBaseClasses}
        >
          The <code>orderId</code> was missing from the Stripe checkout session.
        </Alert>
      )
    }

    if (checkoutSession.metadata.orderId !== order.id) {
      return (
        <Alert
          leftSection={<AlertCircle className='size-6' />}
          rightSection={
            <Button asChild size='xs' variant='destructive' leftSection={<PackageSearch />}>
              <Link href={`/order/${id}`}>View Order</Link>
            </Button>
          }
          variant={'destructive'}
          className={alertBaseClasses}
        >
          The Stripe checkout session <code>orderId</code> does not match the order's <code>id</code>.
        </Alert>
      )
    }

    ///////////////////////////////////////////////////////////////////////////
    //
    // checkoutSession.status     Meaning
    // 'open'                     Still in progress, and payment processing hasn't started
    // 'complete'                 Checkout finished, though a delayed payment may still be processing
    // 'expired'                  The session is dead and can't be used
    //
    ///////////////////////////////////////////////////////////////////////////

    // # If the user goes back to the order, can they still pay?
    // # For example, let's say they used a delayed payment method.
    // # And it took a few days, then it failed.
    // # In practice, an order.paymentStatus.status of "FAILED" will still show the form,
    // # but is the session still valid? Or will it create a new one?

    if (checkoutSession.status === 'expired') {
      return (
        <Alert
          leftSection={<AlertCircle className='size-6' />}
          rightSection={
            <Button asChild size='xs' variant='destructive' leftSection={<PackageSearch />}>
              <Link href={`/order/${id}`}>View Order</Link>
            </Button>
          }

          variant={'destructive'}
          className={alertBaseClasses}
        >
          The Stripe checkout session has expired.
        </Alert>
      )
    }

    ///////////////////////////////////////////////////////////////////////////
    //
    // Stripe can redirect to your return_url while the session is open, so this needs to be handled.
    // 'open' lasts from creation until the session either completes or expires.
    // Our checkout session is created when the order page loads.
    //
    // Under normal circumstances, a user isn't going to hit the /order/[id]/stripe-payment-status
    // until the order is 'complete'. However, they could conceivably manually go to this URL while
    // the session is still open. A customer can also cancel or fail on a redirect-based payment
    // method's page and be sent back.
    //
    ///////////////////////////////////////////////////////////////////////////

    if (checkoutSession.status === 'open') {
      if (order.isPaid) {
        return (
          <Alert
            leftSection={<CircleCheck className='size-6' />}

            rightSection={
              <Button asChild size='xs' variant='success' leftSection={<PackageSearch />}>
                <Link href={`/order/${id}`}>View Order</Link>
              </Button>
            }

            variant={'success'}
            className={alertBaseClasses}
          >
            This order has already been paid. You don't need to do anything else.
          </Alert>
        )
      }

      return (
        <Alert
          leftSection={<AlertCircle className='size-6' />}
          rightSection={
            <Button asChild size='xs' variant='destructive' leftSection={<PackageSearch />}>
              <Link href={`/order/${id}`}>View Order</Link>
            </Button>
          }
          variant='destructive'
          className={alertBaseClasses}
        >
          Your payment wasn't completed. View your order to try again.
        </Alert>
      )
    }

    // We've already handled 'expired' and 'open', so technically 'complete' is
    // all that's left. However, this is still useful as a fallback/failsafe.
    if (checkoutSession.status !== 'complete') {
      return (
        <Alert
          leftSection={<AlertCircle className='size-6' />}
          rightSection={
            <Button asChild size='xs' variant='destructive' leftSection={<PackageSearch />}>
              <Link href={`/order/${id}`}>View Order</Link>
            </Button>
          }

          variant={'destructive'}
          className={alertBaseClasses}
        >
          We couldn't determine the status of your payment. View your order for details.
        </Alert>
      )
    }

    // We could just append the logic from renderPaymentStatus()
    // here directly, but conceptually it makes sense to separate
    // them from the above failures.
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
          PAYMENT STATUS
        </Title>

        {renderContent()}
      </PageContainer>
    </Page>
  )
}

export default PageStripePaymentStatus
