'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
// import { z } from 'zod'

import { updateUserAddress } from '@/actions'
import { Button, Input } from '@/components'
import type { UserAddress } from '@/types'

// const UserAddressSchema = z.object({
//   fullName: z.string().min(3, 'Name must be at least 3 characters'),
//   streetAddress: z.string().min(3, 'Address must be at least 3 characters'),
//   city: z.string().min(3, 'City must be at least 3 characters'),
//   postalCode: z.string().min(3, 'Postal code must be at least 3 characters'),
//   country: z.string().min(3, 'Country must be at least 3 characters')
// })

/* ========================================================================

======================================================================== */
// # Brad used react-hook-form for validation.
// # We will eventually use TanStack Form.

export const ShippingAddressForm = ({ userAddress }: { userAddress: UserAddress | null | undefined }) => {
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

  const [streetAddress, setStreetAddress] = useState(() => {
    if (userAddress && typeof userAddress === 'object' && typeof userAddress.streetAddress === 'string') {
      return userAddress.streetAddress
    }
    return ''
  })

  const [city, setCity] = useState(() => {
    if (userAddress && typeof userAddress === 'object' && typeof userAddress.city === 'string') {
      return userAddress.city
    }
    return ''
  })

  // Presumably, state is not collectec because it can be inferred from postalCode.
  // But we're also obtaining country manually, so this means we would need a sufficiently
  // sophisticated postalCode inference algorithm.
  const [postalCode, setPostalCode] = useState(() => {
    if (userAddress && typeof userAddress === 'object' && typeof userAddress.postalCode === 'string') {
      return userAddress.postalCode
    }
    return ''
  })

  const [country, setCountry] = useState(() => {
    if (userAddress && typeof userAddress === 'object' && typeof userAddress.country === 'string') {
      return userAddress.country
    }
    return ''
  })

  /* ======================
        handleSubmit()
  ====================== */

  const handleSubmit = (e: React.MouseEvent<HTMLButtonElement, MouseEvent>) => {
    e.preventDefault()

    if (!fullName || !streetAddress || !city || !postalCode || !country) {
      toast.error('Please complete all required fields.')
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
        } = await updateUserAddress({
          fullName,
          streetAddress,
          city,
          postalCode,
          country
        })

        if (success !== true) {
          toast.error(message)
          return
        }

        toast.success('Shipping address complete!')
        router.push('/payment-method')
      } catch (err) {
        if (err && typeof err === 'object' && 'message' in err) {
          toast.error(err.message)
        } else {
          toast.error('An error occurred.')
        }
      } finally {
        setFullName('')
        setStreetAddress('')
        setCity('')
        setPostalCode('')
        setCountry('')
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

        inputProps={{
          className: 'bg-card-accented',
          autoComplete: 'off',
          name: 'fullName',
          onChange: (e) => setFullName(e.target.value),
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

        inputProps={{
          className: 'bg-card-accented',
          autoComplete: 'off',
          name: 'streetAddress',
          onChange: (e) => setStreetAddress(e.target.value),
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

        inputProps={{
          className: 'bg-card-accented',
          autoComplete: 'off',
          name: 'city',
          onChange: (e) => setCity(e.target.value),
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

        inputProps={{
          className: 'bg-card-accented',
          autoComplete: 'off',
          name: 'postalCode',
          onChange: (e) => setPostalCode(e.target.value),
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

        inputProps={{
          className: 'bg-card-accented',
          autoComplete: 'off',
          name: 'country',
          onChange: (e) => setCountry(e.target.value),
          placeholder: 'Country...',
          spellCheck: false,
          type: 'text',
          value: country
        }}
      />

      <Button className='flex w-full' loading={isPending} type='button' onClick={handleSubmit}>
        {isPending ? 'Submitting' : 'Submit'}
      </Button>
    </form>
  )
}
