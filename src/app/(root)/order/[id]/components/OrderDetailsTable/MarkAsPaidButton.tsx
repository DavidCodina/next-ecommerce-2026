'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { UserCog } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components'

import { adminUpdateOrderToPaid } from '@/actions' // For cash on delivery payments

/* ========================================================================

======================================================================== */

export const MarkAsPaidButton = ({ orderId }: { orderId: string }) => {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  /* ======================
        handleUpdate()
  ====================== */

  const handleUpdate = () => {
    if (isPending) return

    startTransition(async () => {
      const { message, success } = await adminUpdateOrderToPaid({ orderId })
      if (success !== true) {
        toast.error(message)
      } else {
        toast.success(message)
        // Refresh current route to get new RSC payload with fresh data from getOrderById(id)
        router.refresh()
      }
    })
  }

  /* ======================
          return
  ====================== */

  return (
    <div>
      <Button
        className='flex w-full'
        leftSection={<UserCog />}
        loading={isPending}
        onClick={handleUpdate}
        size='sm'
        type='button'
      >
        {isPending ? 'Processing...' : 'Mark As Paid'}
      </Button>

      <div className='text-muted-foreground mt-1 text-center text-xs'>For admin COD payment processing.</div>
    </div>
  )
}
