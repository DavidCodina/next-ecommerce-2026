'use client'

import { loadStripe } from '@stripe/stripe-js'
import { Elements } from '@stripe/react-stripe-js'
import { useTheme } from 'next-themes'

import { StripeForm } from './StripeForm'

type StripePaymentProps = {
  clientSecret: string
  orderId: string
  priceInCents: number
}

/* ========================================================================

======================================================================== */

export const StripePayment = ({ priceInCents, orderId, clientSecret }: StripePaymentProps) => {
  const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY as string)
  const { theme, systemTheme } = useTheme()

  /* ======================
          return
  ====================== */

  return (
    <>
      <div className='text-primary font-semibold'>Stripe Checkout</div>

      <Elements
        options={{
          clientSecret,
          // Todo: create custom themes.
          appearance: {
            theme:
              theme === 'dark' ? 'night' : theme === 'light' ? 'stripe' : systemTheme === 'light' ? 'stripe' : 'night'
          }
        }}
        stripe={stripePromise}
      >
        <StripeForm orderId={orderId} priceInCents={priceInCents} />
      </Elements>
    </>
  )
}
