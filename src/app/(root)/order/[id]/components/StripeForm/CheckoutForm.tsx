'use client'

import { useState } from 'react'
import { ContactDetailsElement, PaymentElement, useCheckoutElements } from '@stripe/react-stripe-js/checkout'
import { CreditCard } from 'lucide-react'
import { Button } from '@/components'

/* ========================================================================

======================================================================== */
// Stripe Dummy Card Number: 4242 4242 4242 4242
// Expiration:               12/34
// Security Code:            123
// Zip Code:                 80044 (Arbitrary)
// Email:                    david@example.com

export const CheckoutForm = () => {
  const checkoutState = useCheckoutElements()
  const [isPending, setIsPending] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  if (checkoutState.type === 'loading') return <div>Loading...</div>
  if (checkoutState.type === 'error') {
    return <div className='text-destructive'>Error: {checkoutState.error.message}</div>
  }

  const { checkout } = checkoutState

  /* ======================
        handleSubmit()
  ====================== */

  const handleSubmit = async (e: React.MouseEvent<HTMLButtonElement, MouseEvent>) => {
    e.preventDefault()

    setIsPending(true)
    setErrorMessage('')

    try {
      const result = await checkout.confirm(/*{}*/)

      if (result.type === 'error') {
        console.error(result.error)
        setErrorMessage(result.error.message ?? 'An unknown error occurred.')
      }

      // On success, Stripe redirects to the return_url specified during stripe.checkout.sessions.create({ ... })
      // return_url: `${SERVER_URL}/order/${order.id}/stripe-payment-status?session_id={CHECKOUT_SESSION_ID}`,
    } catch (err) {
      console.error(err)
      setErrorMessage('An unknown error occurred.')
    } finally {
      setIsPending(false)
    }
  }

  /* ======================

  ====================== */
  // # Fix styles
  // # Also could switch to using <Alert /> for errorMessage.

  return (
    <form className='space-y-4' onSubmit={(e) => e.preventDefault()} noValidate>
      {errorMessage && <div className='text-destructive'>{errorMessage}</div>}

      <ContactDetailsElement />

      <PaymentElement
      // # Research options...
      // options={{
      //   layout: "accordion"
      // }}
      />

      <Button className='w-full' leftSection={<CreditCard />} loading={isPending} onClick={handleSubmit}>
        {isPending ? 'Purchasing...' : `Purchase ${checkout.total.total.amount}`}
      </Button>
    </form>
  )
}
