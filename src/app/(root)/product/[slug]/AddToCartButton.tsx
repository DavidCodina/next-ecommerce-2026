'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Loader, Minus, Plus } from 'lucide-react'

import { Button } from '@/components'
import { addItemToCart, removeItemFromCart } from '@/actions'
import { SafeCart, CartItem } from '@/types'

type AddToCartButtonProps = {
  cart?: SafeCart | null
  item: CartItem
}

/* ========================================================================

======================================================================== */
// # This is a bad implementation. What we really want is state
// # that is allows the user to add a certain number of items.

// # Name of this component should probably be UpdateCartButton since it also removes items.

// # Currently, when pending the +/- turn to spinners. Obviously, that's not what we want.

export const AddToCartButton = ({ cart = null, item }: AddToCartButtonProps) => {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  /* ======================
       handleAddToCart()
  ====================== */

  const handleAddToCart = async () => {
    if (isPending) {
      return
    }
    startTransition(async () => {
      const { message, success } = await addItemToCart(item)
      if (success === true) {
        // ^ Not a fan of directly toasting res.message.
        toast.success(message, {
          // https://sonner.emilkowal.ski/toast
          action: {
            label: 'Go To Cart',
            onClick: () => router.push('/cart')
          },
          duration: Infinity
        })
        return
      }
      if (success === false) {
        // ^ Not a fan of directly toasting res.message.
        toast.error(message)
        return
      }
    })
  }

  /* ======================
    handleRemoveFromCart()
  ====================== */

  const handleRemoveFromCart = async () => {
    if (isPending) {
      return
    }
    startTransition(async () => {
      const { message, success } = await removeItemFromCart(item.productId)
      // ^ Not a fan of directly toasting res.message.
      if (success === true) {
        toast.success(message)
        return
      }
      // ^ Not a fan of directly toasting res.message.
      if (success === false) {
        toast.error(message)
        return
      }
    })
  }

  /* ======================
      renderButton()
  ====================== */

  const renderButton = () => {
    const itemExistsInCart = cart && cart.items.find((x) => x.productId === item.productId)

    if (itemExistsInCart) {
      return (
        <div className='border-primary text-primary flex w-full items-center justify-between rounded-lg border'>
          <button className='cursor-pointer px-2 py-1.5' onClick={handleRemoveFromCart} type='button'>
            {isPending ? (
              <Loader className='pointer-events-none size-4 animate-spin' />
            ) : (
              <Minus className='pointer-events-none size-4' />
            )}
          </button>

          <span className='px-2 font-medium'>{itemExistsInCart.qty}</span>

          <button className='cursor-pointer px-2 py-1.5' onClick={handleAddToCart} type='button'>
            {isPending ? (
              <Loader className='pointer-events-none size-4 animate-spin' />
            ) : (
              <Plus className='pointer-events-none size-4' />
            )}
          </button>
        </div>
      )
    }

    return (
      <Button
        className='flex w-full'
        leftSection={<Plus />}
        loading={isPending}
        onClick={handleAddToCart}
        size='sm'
        type='button'
      >
        Add To Cart
      </Button>
    )
  }

  /* ======================
          return
  ====================== */

  return renderButton()
}
