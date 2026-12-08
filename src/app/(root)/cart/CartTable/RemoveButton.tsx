'use client'

import * as React from 'react'
import { toast } from 'sonner'
import { Loader, Minus } from 'lucide-react'
import { removeItemFromCart } from '@/actions'
import { Button } from '@/components'
import type { CartItem } from '@/types'

/* ========================================================================

======================================================================== */

export const RemoveButton = ({ item }: { item: CartItem }) => {
  const [isPending, startTransition] = React.useTransition()

  return (
    <Button
      isIcon
      loading={isPending}
      loader={<Loader className='animate-spin' />}
      size='xs'
      onClick={() =>
        startTransition(async () => {
          const { message, success } = await removeItemFromCart(item.productId)

          if (!success) {
            toast.error(message)
          }
        })
      }
    >
      <Minus />
    </Button>
  )
}
