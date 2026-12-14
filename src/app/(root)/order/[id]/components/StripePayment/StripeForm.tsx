'use client'

import { useState } from 'react'
import { LinkAuthenticationElement, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js'
import { CreditCard } from 'lucide-react'
import { Button } from '@/components'
import { formatCurrency } from '@/utils'
import { SERVER_URL } from '@/lib/constants'

type StripeFormProps = {
  orderId: string
  priceInCents: number
}

/* ========================================================================

======================================================================== */
// Stripe Dummy Card Number: 4242 4242 4242 4242
// Expiration:               12/34
// Security Code:            123
// Zip Code:                 80044 (Arbitrary)
// Email:                    david@example.com

export const StripeForm = ({ orderId, priceInCents }: StripeFormProps) => {
  const stripe = useStripe()
  const elements = useElements() // Passed into stripe.confirmPayment()

  const [isPending, setIsPending] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [email, setEmail] = useState('')

  /* ======================
        handleSubmit()
  ====================== */

  const handleSubmit = async (e: React.MouseEvent<HTMLButtonElement, MouseEvent>) => {
    e.preventDefault()

    if (stripe === null || elements === null) {
      return
    }

    // # We may want to add a toast notification here.
    // # Or use setErrorMessage()
    if (email === null) {
      return
    }

    setIsPending(true)

    stripe
      .confirmPayment({
        elements,
        confirmParams: {
          return_url: `${SERVER_URL}/order/${orderId}/stripe-payment-success`
        }
      })
      .then((result) => {
        const { error } = result

        // # Add console.error() here.

        // # Review stripe docs for specific error types.
        if (error?.type === 'card_error' || error?.type === 'validation_error') {
          setErrorMessage(error?.message ?? 'An unknown error occurred.')
        } else if (error) {
          setErrorMessage('An unknown error occurred')
        }
        return result
      })
      .catch((err) => {
        // # Add console.error() here.
        return err
      })
      .finally(() => {
        setIsPending(false)
      })
  }

  /* ======================

  ====================== */
  // # Fix styles
  // # Also could switch to using <Alert /> for errorMessage.

  return (
    <form
      className='space-y-4'

      onSubmit={(e) => e.preventDefault()}

      noValidate
    >
      {errorMessage && <div className='text-destructive'>{errorMessage}</div>}

      <PaymentElement />

      {/* This is related to the Stripe Link feature, which let's users save their payment details. 
      The email input can help recognize returning customers. */}

      <LinkAuthenticationElement onChange={(e) => setEmail(e.value.email)} />

      {/* Note: priceInCents/100 technically couuld produce a float that isn't exactly the decimal you "meant", 
      but for display it's safe, because Intl.NumberFormat rounds to 2 decimal places anyway. */}
      <Button
        className='w-full'
        disabled={stripe === null || elements === null}
        leftSection={<CreditCard />}
        loading={isPending}
        onClick={handleSubmit}
      >
        {isPending ? 'Purchasing...' : `Purchase ${formatCurrency(priceInCents / 100)}`}
      </Button>
    </form>
  )
}
