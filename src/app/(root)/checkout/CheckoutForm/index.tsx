'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
// import { z } from 'zod'

import { updateUserCheckout } from '@/actions'
import { Button, Input, RadioGroup } from '@/components'

import { PAYMENT_METHODS } from '@/lib/constants'

import type { UserAddress } from '@/types'
import type { RadioValue, RadioItemType } from '@/components'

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

type CheckoutFormProps = {
  userAddress: UserAddress | null | undefined
  preferredPaymentMethod: string | null | undefined
}

/* ========================================================================

======================================================================== */
// # Brad used react-hook-form for validation.
// # Eventually implement TanStack Form here.

export const CheckoutForm = ({ preferredPaymentMethod, userAddress }: CheckoutFormProps) => {
  const router = useRouter()

  /* ======================
        state & refs
  ====================== */

  const [isPending, startTransition] = useTransition()

  const [fullName, setFullName] = useState(() => {
    if (userAddress && typeof userAddress === 'object' && typeof userAddress.fullName === 'string') {
      return userAddress.fullName
    }
    return ''
  })

  const [fullNameError, setFullNameError] = useState('')
  const [fullNameTouched, setFullNameTouched] = useState(false)

  const [streetAddress, setStreetAddress] = useState(() => {
    if (userAddress && typeof userAddress === 'object' && typeof userAddress.streetAddress === 'string') {
      return userAddress.streetAddress
    }
    return ''
  })

  const [streetAddressError, setStreetAddressError] = useState('')
  const [streetAddressTouched, setStreetAddressTouched] = useState(false)

  const [city, setCity] = useState(() => {
    if (userAddress && typeof userAddress === 'object' && typeof userAddress.city === 'string') {
      return userAddress.city
    }
    return ''
  })

  const [cityError, setCityError] = useState('')
  const [cityTouched, setCityTouched] = useState(false)

  // Presumably, state is not collectec because it can be inferred from postalCode.
  // But we're also obtaining country manually, so this means we would need a sufficiently
  // sophisticated postalCode inference algorithm.
  const [postalCode, setPostalCode] = useState(() => {
    if (userAddress && typeof userAddress === 'object' && typeof userAddress.postalCode === 'string') {
      return userAddress.postalCode
    }
    return ''
  })

  const [postalCodeError, setPostalCodeError] = useState('')
  const [postalCodeTouched, setPostalCodeTouched] = useState(false)

  const [country, setCountry] = useState(() => {
    if (userAddress && typeof userAddress === 'object' && typeof userAddress.country === 'string') {
      return userAddress.country
    }
    return ''
  })

  const [countryError, setCountryError] = useState('')
  const [countryTouched, setCountryTouched] = useState(false)

  const [paymentMethod, setPaymentMethod] = useState<RadioValue>(() => {
    if (typeof preferredPaymentMethod === 'string') {
      return preferredPaymentMethod
    }
    return ''
  })

  const [paymentMethodError, setPaymentMethodError] = useState('')
  const [paymentMethodTouched, setPaymentMethodTouched] = useState(false)

  /* ======================
    validateFullName()
  ====================== */

  const validateFullName = (value?: string) => {
    value = typeof value === 'string' ? value : fullName
    let error = ''

    if (typeof value !== 'string') {
      error = 'Invalid type'
      setFullNameError(error)
      return error
    }

    if (value.trim() === '') {
      error = 'Required'
      setFullNameError(error)
      return error
    }

    setFullNameError('')
    return ''
  }

  /* ======================
    validateStreetAddress()
  ====================== */

  const validateStreetAddress = (value?: string) => {
    value = typeof value === 'string' ? value : streetAddress
    let error = ''

    if (typeof value !== 'string') {
      error = 'Invalid type'
      setStreetAddressError(error)
      return error
    }

    if (value.trim() === '') {
      error = 'Required'
      setStreetAddressError(error)
      return error
    }

    setStreetAddressError('')
    return ''
  }

  /* ======================
        validateCity()
  ====================== */

  const validateCity = (value?: string) => {
    value = typeof value === 'string' ? value : city
    let error = ''

    if (typeof value !== 'string') {
      error = 'Invalid type'
      setCityError(error)
      return error
    }

    if (value.trim() === '') {
      error = 'Required'
      setCityError(error)
      return error
    }

    setCityError('')
    return ''
  }

  /* ======================
      validatePostalCode()
  ====================== */

  const validatePostalCode = (value?: string) => {
    value = typeof value === 'string' ? value : postalCode
    let error = ''

    if (typeof value !== 'string') {
      error = 'Invalid type'
      setPostalCodeError(error)
      return error
    }

    if (value.trim() === '') {
      error = 'Required'
      setPostalCodeError(error)
      return error
    }

    setPostalCodeError('')
    return ''
  }

  /* ======================
      validateCountry()
  ====================== */

  const validateCountry = (value?: string) => {
    value = typeof value === 'string' ? value : country
    let error = ''

    if (typeof value !== 'string') {
      error = 'Invalid type'
      setCountryError(error)
      return error
    }

    if (value.trim() === '') {
      error = 'Required'
      setCountryError(error)
      return error
    }

    setCountryError('')
    return ''
  }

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
    const touchers: React.Dispatch<React.SetStateAction<boolean>>[] = [
      setFullNameTouched,
      setStreetAddressTouched,
      setCityTouched,
      setPostalCodeTouched,
      setCountryTouched,
      setPaymentMethodTouched
    ]

    touchers.forEach((toucher) => {
      toucher(true)
    })

    const validators: (() => string)[] = [
      validateFullName,
      validateStreetAddress,
      validateCity,
      validatePostalCode,
      validateCountry,
      validatePaymentMethod
    ]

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
        handleSubmit()
  ====================== */

  const handleSubmit = (e: React.MouseEvent<HTMLButtonElement, MouseEvent>) => {
    e.preventDefault()

    const { isValid } = validate()

    if (!isValid) {
      toast.error('Unable to submit the form!')
      return
    }

    const address: UserAddress = {
      fullName,
      streetAddress,
      city,
      postalCode,
      country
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
        } = await updateUserCheckout({
          address: address,
          paymentMethod
        })

        if (success !== true) {
          toast.error(message)
          return
        }

        /* ======================
          Post-success Cleanup
        ====================== */

        router.push('/create-order')

        setFullName('')
        setFullNameTouched(false)

        setStreetAddress('')
        setStreetAddressTouched(false)

        setCity('')
        setCityTouched(false)

        setPostalCode('')
        setPostalCodeTouched(false)

        setCountry('')
        setCountryTouched(false)

        setPaymentMethod('')
        setPaymentMethodTouched(false)
      } catch (err) {
        if (err && typeof err === 'object' && 'message' in err) {
          toast.error(err.message)
        } else {
          toast.error('An error occurred.')
        }
      } finally {
        // ...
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
      <Input
        labelProps={{
          children: 'Full Name',
          labelRequired: true
        }}

        error={fullNameError}
        touched={fullNameTouched}

        inputProps={{
          className: 'bg-card-accented',
          autoComplete: 'off',
          name: 'fullName',
          onBlur: (e) => {
            const value = e.target.value
            if (!fullNameTouched) {
              setFullNameTouched(true)
            }
            validateFullName(value)
          },
          onChange: (e) => {
            const value = e.target.value
            setFullName(value)
            if (fullNameTouched) {
              validateFullName(value)
            }
          },
          placeholder: 'Full Name...',
          spellCheck: false,
          type: 'text',
          value: fullName
        }}
      />

      <Input
        labelProps={{
          children: 'Street',
          labelRequired: true
        }}

        error={streetAddressError}
        touched={streetAddressTouched}

        inputProps={{
          className: 'bg-card-accented',
          autoComplete: 'off',
          name: 'streetAddress',
          onBlur: (e) => {
            const value = e.target.value
            if (!streetAddressTouched) {
              setStreetAddressTouched(true)
            }
            validateStreetAddress(value)
          },
          onChange: (e) => {
            const value = e.target.value
            setStreetAddress(value)
            if (streetAddressTouched) {
              validateStreetAddress(value)
            }
          },
          placeholder: 'Street...',
          spellCheck: false,
          type: 'text',
          value: streetAddress
        }}
      />

      <Input
        labelProps={{
          children: 'City',
          labelRequired: true
        }}

        error={cityError}
        touched={cityTouched}

        inputProps={{
          className: 'bg-card-accented',
          autoComplete: 'off',
          name: 'city',
          onBlur: (e) => {
            const value = e.target.value
            if (!cityTouched) {
              setCityTouched(true)
            }
            validateCity(value)
          },
          onChange: (e) => {
            const value = e.target.value
            setCity(value)
            if (cityTouched) {
              validateCity(value)
            }
          },
          placeholder: 'City...',
          spellCheck: false,
          type: 'text',
          value: city
        }}
      />

      <Input
        labelProps={{
          children: 'Postal Code',
          labelRequired: true
        }}

        error={postalCodeError}
        touched={postalCodeTouched}

        inputProps={{
          className: 'bg-card-accented',
          autoComplete: 'off',
          name: 'postalCode',
          onBlur: (e) => {
            const value = e.target.value
            if (!postalCodeTouched) {
              setPostalCodeTouched(true)
            }
            validatePostalCode(value)
          },
          onChange: (e) => {
            const value = e.target.value
            setPostalCode(value)
            if (postalCodeTouched) {
              validatePostalCode(value)
            }
          },
          placeholder: 'Postal Code...',
          spellCheck: false,
          type: 'text',
          value: postalCode
        }}
      />

      <Input
        labelProps={{
          children: 'Country',
          labelRequired: true
        }}

        error={countryError}
        touched={countryTouched}

        inputProps={{
          className: 'bg-card-accented',
          autoComplete: 'off',
          name: 'country',

          onBlur: (e) => {
            const value = e.target.value
            if (!countryTouched) {
              setCountryTouched(true)
            }
            validateCountry(value)
          },
          onChange: (e) => {
            const value = e.target.value
            setCountry(value)
            if (countryTouched) {
              validateCountry(value)
            }
          },
          placeholder: 'Country...',
          spellCheck: false,
          type: 'text',
          value: country
        }}
      />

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

        items={paymentMethods}
        name='paymentMethod'
        value={paymentMethod}
      />

      <Button className='flex w-full' loading={isPending} type='button' onClick={handleSubmit}>
        {isPending ? 'Submitting' : 'Submit'}
      </Button>
    </form>
  )
}
