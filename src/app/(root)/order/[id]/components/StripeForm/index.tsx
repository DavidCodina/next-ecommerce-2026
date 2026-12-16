'use client'

import { loadStripe } from '@stripe/stripe-js'
// https://docs.stripe.com/js/react_stripe_js/checkout/checkout_provider

import { CheckoutElementsProvider } from '@stripe/react-stripe-js/checkout'
import { useTheme } from 'next-themes'
import { Form } from './Form'

type StripePaymentProps = {
  clientSecret: string
}

// Module scope: don't recreate this on every render.
const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY as string)

/* ========================================================================

======================================================================== */

export const StripeForm = ({ clientSecret }: StripePaymentProps) => {
  const { theme, systemTheme } = useTheme()
  const resolved = theme === 'system' || !theme ? systemTheme : theme

  /* ======================
          return
  ====================== */

  return (
    <>
      <div className='text-primary font-semibold'>Stripe Checkout</div>

      <CheckoutElementsProvider
        stripe={stripePromise}
        options={{
          clientSecret,
          elementsOptions: {
            appearance: { theme: resolved === 'dark' ? 'night' : 'stripe' }
          }
        }}
      >
        {/* # Switch name to CheckoutForm */}
        <Form />
      </CheckoutElementsProvider>
    </>
  )
}
