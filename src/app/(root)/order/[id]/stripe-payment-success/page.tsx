import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import Stripe from 'stripe'
import { PackageSearch } from 'lucide-react'

import { getOrderById } from '@/actions'
import { Button, Page, PageContainer, Title } from '@/components'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY as string)

type Params = Promise<{ id: string }>
type SearchParams = Promise<{ payment_intent: string }>

type PageProps = {
  params: Params
  searchParams: SearchParams
}

/* ========================================================================

======================================================================== */
///////////////////////////////////////////////////////////////////////////
//
// Note: The StripeForm's handleSubmit depends on this file's parent directory
// being stripe-payment-success:
//
//   stripe.confirmPayment({
//     elements,
//     confirmParams: {
//       return_url: `${SERVER_URL}/order/${orderId}/stripe-payment-success`
//     }
//   })
//
// The URL will look something like this:
//
//   http://localhost:3000/order/450bae2f-5d68-41ba-b57f-ee89dfa0a175/stripe-payment-success
//   ?payment_intent=pi_3UkVC42KoYCkp3cr1brbAKri
//   &payment_intent_client_secret=pi_3UkVC42KoYCkp3cr1brbAKri_secret_98TvpgOh1cH0F5yxeKyOhtuJH&redirect_status=succeeded
//
// You should now be able to go to the Stripe website Transactions dashboard here:
// https://dashboard.stripe.com/acct_1OxEcY2KoYCkp3cr/test/payments
// to see the transaction record.
//
//
///////////////////////////////////////////////////////////////////////////

export const instant = false

const PageStripePaymentSuccess = async (props: PageProps) => {
  const { id } = await props.params
  const { payment_intent: paymentIntentId } = await props.searchParams

  // Fetch order
  const { data: order } = await getOrderById(id)
  if (!order) notFound()

  // Retrieve payment intent
  const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId)

  // Check if payment intent is valid
  if (paymentIntent.metadata.orderId === null || paymentIntent.metadata.orderId !== order.id.toString()) {
    return notFound()
  }

  // Check if payment is successful
  const isSuccess = paymentIntent.status === 'succeeded'

  // # Not

  if (!isSuccess) return redirect(`/order/${id}`)

  /* ======================
          return
  ====================== */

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

        {/* # Note: Until we set up the webhook, the associated order/[id] page
        # will show a status of "Not paid".

        # The webhook doesn't work on localhost by default. If you want to get around
        # this you can use NGROK. However, a hacky solution for dev 
        # could just be to check the isSuccess value above and then make a DB call
        # ourselves. Obviously, that's a super bad idea for production, but it could
        # work here as a temporary measure.
        
        # Of course, if you do that, then there MUST also be development checks on the
        # server action. Otherwise, you've just opened up an endpont that allows anyone
        # to update their orders to paid!!! */}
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
