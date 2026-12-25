'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

import { createOrder } from '@/actions'
import { Button } from '@/components'

/* ========================================================================

======================================================================== */

export const CreateOrderButton = () => {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  /* ======================
      handlePlaceOrder()
  ====================== */

  const handlePlaceOrder = async (e: React.MouseEvent<HTMLButtonElement, MouseEvent>) => {
    e.preventDefault()
    if (isPending) return

    startTransition(async () => {
      try {
        const {
          // code,
          // data: order,
          message,
          success,
          redirectTo
        } = await createOrder()

        if (success === true) {
          toast.success('Order created.')
        } else {
          toast.error(message)
        }

        if (redirectTo) {
          router.push(redirectTo)
        }
      } catch (_err) {
        toast.error('Unable to create order.')
      }
    })
  }

  /* ======================
          return
  ====================== */

  return (
    <Button className='flex w-full' loading={isPending} size='sm' type='button' onClick={handlePlaceOrder}>
      {isPending ? 'Creating Order...' : 'Create Order'}
    </Button>
  )
}
