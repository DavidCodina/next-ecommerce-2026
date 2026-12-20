'use client'

import * as React from 'react'
import { toast } from 'sonner'
import { Loader, Trash } from 'lucide-react'

import { cn } from '@/utils'
import { adminDeleteProductImage } from '@/actions'

type DeleteProductImageButtonProps = React.ComponentProps<'button'> & {
  productId: string
  url: string

  onDeleteStart: () => void
  onDeleteEnd: () => void
  onDeleted?: (arg: { productId: string; url: string }) => void
}

/* ========================================================================
   
======================================================================== */

export const DeleteProductImageButton = ({
  className = '',
  disabled = false,
  onClick,
  onDeleteStart,
  onDeleteEnd,
  onDeleted,
  url,
  productId,
  ...otherProps
}: DeleteProductImageButtonProps) => {
  /* ======================
        state & refs
  ====================== */

  const [pending, setPending] = React.useState(false)

  /* ======================
  handleDeleteProductImage()
  ====================== */

  const handleDeleteProductImage = async () => {
    if (pending || disabled) return

    if (!url || typeof url !== 'string') {
      toast.error('Unable to delete file. The `url` property is missing or invalid.')
      return
    }

    if (!productId || typeof productId !== 'string') {
      toast.error('Unable to delete file. The `productId` property is missing or invalid.')
      return
    }

    setPending(true)
    onDeleteStart?.()

    try {
      const {
        // code,
        // data,
        message,
        success
      } = await adminDeleteProductImage(productId, { url })

      if (success === true) {
        onDeleted?.({ productId, url })
        toast.success('File deleted.')
      } else {
        toast.error(message)
      }
    } catch (_err) {
      toast.error('Unable to delete file.')
    } finally {
      setPending(false)
      onDeleteEnd?.()
    }
  }

  /* ======================
          return
  ====================== */

  return (
    <button
      {...otherProps}
      aria-label='Delete Product Image'
      disabled={pending || disabled}
      className={cn(
        'text-muted-foreground hover:text-destructive absolute top-1 right-0 m-0 p-0',
        className,
        (pending || disabled) && 'pointer-events-none'
      )}
      onClick={(e) => {
        if (pending || disabled) return
        onClick?.(e)
        handleDeleteProductImage()
      }}
      title='Delete Product Image'
      type='button'
    >
      {pending ? <Loader className='animate-spin' /> : <Trash />}
    </button>
  )
}
