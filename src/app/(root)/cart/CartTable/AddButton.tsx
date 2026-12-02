'use client'

import * as React from 'react'
import { toast } from 'sonner'
import { Loader, Plus } from 'lucide-react'
import { addItemToCart } from '@/actions'
import { Button } from '@/components'
import type { CartItem } from '@/types'

/* ========================================================================

======================================================================== */

export const AddButton = ({ item }: { item: CartItem }) => {
  const [isPending, startTransition] = React.useTransition()

  return (
    <Button
      isIcon
      loading={isPending}
      loader={<Loader className='animate-spin' />}
      size='xs'
      onClick={() =>
        startTransition(async () => {
          const { message, success } = await addItemToCart(item)

          if (!success) {
            toast.error(message)
          }
        })
      }
    >
      <Plus />
    </Button>
  )
}
