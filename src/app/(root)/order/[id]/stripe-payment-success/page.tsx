import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import Stripe from 'stripe'
import { PackageSearch } from 'lucide-react'

import { getOrderById } from '@/actions'
import { Button, Page, PageContainer, Title } from '@/components'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY as string, {
  apiVersion: '2026-11-18.endive'
})

type Params = Promise<{ id: string }>
type SearchParams = Promise<{ session_id?: string }>

type PageProps = {
  params: Params
  searchParams: SearchParams
}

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

// # Update name here to PageStripePaymentStatus
const PageStripePaymentSuccess = async (props: PageProps) => {
  // # Add more validation for searchParams.

  const { id } = await props.params

  const { session_id: sessionId } = await props.searchParams

  // Fetch order
  const { data: order } = await getOrderById(id)
  if (!order) notFound()

  // No session id in the URL: nothing to verify, send them back to the order.
  if (!sessionId) return redirect(`/order/${id}`)

  // Retrieve checkout session.
  // retrieve() throws if the id is malformed or doesn't exist (e.g., someone edited the URL).
  let checkoutSession: Stripe.Checkout.Session

  try {
    checkoutSession = await stripe.checkout.sessions.retrieve(sessionId, {
      // expand: ["line_items"]
    })
  } catch (err) {
    // # Should this be an error logging case? In theory, anyone can go to this page
    // # with a fake session_id, which would then cause retrieve() to fail and trigger
    // # this block.
    console.error(err)
    return notFound()
  }

  // Check that the session belongs to this order
  if (!checkoutSession.metadata?.orderId || checkoutSession.metadata.orderId !== order.id.toString()) {
    return notFound()
  }

  // Check if payment is successful
  const isSuccess = checkoutSession.status === 'complete' && checkoutSession.payment_status === 'paid'
  // # Could also run a toast here indicating that !isSuccess.

  ///////////////////////////////////////////////////////////////////////////
  //
  // ⚠️ Gotcha: Don't Do This:
  //
  //    if (!isSuccess) return redirect(`/order/${id}`)
  //
  // Redirecting a pending payment to the order page is problematic.
  // In cases of delayed payment methods like SEPA Direct Debit, an order
  // may be in a state of complete but not paid. The UI in the order/[id]
  // page conditionally renders the payment form based on this condition:
  //
  //   !isPaid && paymentMethod === 'Stripe' && stripeClientSecret
  //
  // This invites confusion and a potential double payment attempt.
  //
  // Instead, treat "complete but unpaid" as its own state on THIS page.
  // Replace the isSuccess block with something like this:
  //
  //   // Checkout wasn't finished: back to the order.
  //   if (checkoutSession.status !== 'complete') return redirect(`/order/${id}`)
  //
  //   // 'complete' + 'unpaid' means a delayed payment method (or one that has since failed).
  //   const isPending = checkoutSession.payment_status === 'unpaid'
  //
  // Then in the JSX:
  //
  //   <p className='mb-4 text-center'>
  //   {isPending
  //     ? "We've received your order. Your payment is still processing, and we'll email you if it doesn't go through."
  //     : "Your payment was successful. We're processing your order."}
  //   </p>
  //
  // This fixes the immediate problem here. However, the order/[id] page ALSO
  // needs to know about pending payments.
  //
  // # Show the "processing" message instead of redirecting when the session
  // # is complete but unpaid, and check for a saved 'FAILED' status.
  //
  //
  ///////////////////////////////////////////////////////////////////////////

  // ! This needs to be fixed ASAP!
  if (!isSuccess) return redirect(`/order/${id}`)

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

        <p className='mb-4 text-center'>We are processing your order.</p>

        {/* ⚠️ The webhook doesn't work on localhost by default. If you want 
        to get around this you can use NGROK. */}
        <Button
          asChild
          className='mx-auto flex w-fit'
          size='sm'

          leftSection={<PackageSearch />}
        >
          <Link href={`/order/${id}`}>View Your Order</Link>
        </Button>
      </PageContainer>
    </Page>
  )
}

export default PageStripePaymentSuccess
