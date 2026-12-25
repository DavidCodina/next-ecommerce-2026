'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { toast } from 'sonner'
import { PAYMENT_METHODS } from '@/lib/constants'
// import { z } from 'zod'

import { updateUserPaymentMethod } from '@/actions'
import { Button, RadioGroup } from '@/components'

import type { RadioValue, RadioItemType } from '@/components'

type PaymentMethodFormProps = {
  preferredPaymentMethod: string | null | undefined
}

// export const PaymentMethodSchema = z.object({
//   paymentMethod: z
//     .string()
//     .min(1, 'Payment method required.')
//     .refine((value) => PAYMENT_METHODS.includes(value), {
//       message: 'Invalid payment method.'
//     })
// })

/* ======================
      paymentMethods
====================== */
///////////////////////////////////////////////////////////////////////////
//
// const paymentMethods: RadioItemType[] = [
//   { labelProps: { children: 'PayPal' }, radioProps: { value: 'PayPal' } },
//   { labelProps: { children: 'Stripe' }, radioProps: { value: 'Stripe' } },
//   { labelProps: { children: 'CashOnDelivery' }, radioProps: { value: 'CashOnDelivery' } }
// ]
//
///////////////////////////////////////////////////////////////////////////

const paymentMethods: RadioItemType[] = PAYMENT_METHODS.map((method) => {
  return {
    labelProps: { children: method },
    radioProps: { value: method }
  }
})

/* ========================================================================

======================================================================== */

export const PaymentMethodForm = ({ preferredPaymentMethod }: PaymentMethodFormProps) => {
  const router = useRouter()

  /* ======================
        state & refs
  ====================== */

  const [isPending, startTransition] = useTransition()

  const [paymentMethod, setPaymentMethod] = useState<RadioValue>(() => {
    if (typeof preferredPaymentMethod === 'string') {
      return preferredPaymentMethod
    }
    return ''
  })

  const [paymentMethodError, setPaymentMethodError] = useState('')
  const [paymentMethodTouched, setPaymentMethodTouched] = useState(false)

  /* ======================
    validatePaymentMethod()
  ====================== */

  const validatePaymentMethod = (value?: RadioValue) => {
    value = typeof value === 'string' ? value : paymentMethod
    let error = ''

    if (typeof value !== 'string') {
      error = 'Invalid type'
      setPaymentMethodError(error)
      return error
    }

    if (value.length < 1) {
      error = 'Required'
      setPaymentMethodError(error)
      return error
    }

    setPaymentMethodError('')
    return ''
  }

  /* ======================
        validate()
  ====================== */

  const validate = () => {
    const errors: string[] = []
    const touchers: React.Dispatch<React.SetStateAction<boolean>>[] = [setPaymentMethodTouched]

    touchers.forEach((toucher) => {
      toucher(true)
    })

    const validators: (() => string)[] = [validatePaymentMethod]

    validators.forEach((validator) => {
      const error = validator()
      if (error) {
        errors.push(error)
      }
    })

    if (errors.length >= 1) {
      return { isValid: false, errors: errors }
    }

    return { isValid: true, errors: null }
  }

  /* ======================

  ====================== */

  const handleSubmit = async (e: React.MouseEvent<HTMLButtonElement, MouseEvent>) => {
    e.preventDefault()

    const { isValid } = validate()

    if (!isValid) {
      toast.error('Unable to submit the form!')
      return
    }

    startTransition(async () => {
      try {
        const {
          // code,
          // data,
          // # Eventually use errors to programmatically update form.
          // # errors,
          message,
          success
        } = await updateUserPaymentMethod(paymentMethod)

        if (success !== true) {
          toast.error(message)
          return
        }

        toast.success('Payment method complete!')
        router.push('/create-order')
      } catch (err) {
        if (err && typeof err === 'object' && 'message' in err) {
          toast.error(err.message)
        } else {
          toast.error('An error occurred.')
        }
      } finally {
        setPaymentMethod('')
      }
    })
  }

  /* ======================
          return
  ====================== */

  return (
    <form
      onSubmit={(e) => e.preventDefault()}
      className='bg-card mx-auto max-w-xl space-y-4 rounded-lg border p-4 shadow'
      noValidate
    >
      <RadioGroup
        rootProps={{}}
        labelProps={{
          children: 'Payment Method'
        }}
        error={paymentMethodError}
        touched={paymentMethodTouched}

        onBlur={(value) => {
          if (!paymentMethodTouched) {
            setPaymentMethodTouched(true)
          }
          validatePaymentMethod(value)
        }}
        onChange={(value) => {
          setPaymentMethod(value)
          if (paymentMethodTouched) {
            validatePaymentMethod(value)
          }
        }}

        value={paymentMethod}

        items={paymentMethods}

        name='paymentMethod'
      />

      <Button className='flex w-full' loading={isPending} type='button' onClick={handleSubmit}>
        {isPending ? 'Submitting' : 'Submit'}
      </Button>
    </form>
  )
}
