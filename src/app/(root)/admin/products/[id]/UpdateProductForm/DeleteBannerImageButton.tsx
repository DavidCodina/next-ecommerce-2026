'use client'

import * as React from 'react'
import { toast } from 'sonner'
import { Loader, Trash } from 'lucide-react'

import { cn } from '@/utils'
import { adminDeleteBannerImage } from '@/actions'

type DeleteBannerImageButtonProps = React.ComponentProps<'button'> & {
  isFeatured: boolean
  productId: string

  onDeleteStart: () => void
  onDeleteEnd: () => void
  onDeleted?: (arg: { productId: string }) => void
}

/* ========================================================================
   
======================================================================== */

export const DeleteBannerImageButton = ({
  className = '',
  disabled = false,
  isFeatured,
  onClick,
  onDeleteStart,
  onDeleteEnd,
  onDeleted,
  productId,
  ...otherProps
}: DeleteBannerImageButtonProps) => {
  /* ======================
        state & refs
  ====================== */

  const [pending, setPending] = React.useState(false)

  /* ======================
  handleDeleteBannerImage()
  ====================== */

  const handleDeleteBannerImage = async () => {
    if (pending || disabled) return

    if (!productId || typeof productId !== 'string') {
      toast.error('Unable to delete file. The `productId` property is missing or invalid.')
      return
    }

    if (isFeatured === true) {
      toast.error('Cannot delete the banner of a featured product.')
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
      } = await adminDeleteBannerImage(productId)

      if (success === true) {
        onDeleted?.({ productId })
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
      aria-label='Delete Banner Image'
      disabled={pending || disabled}
      className={cn(
        'text-muted-foreground hover:text-destructive absolute top-1 right-0 m-0 p-0',
        className,
        (pending || disabled) && 'pointer-events-none'
      )}
      onClick={(e) => {
        if (pending || disabled) return
        onClick?.(e)
        handleDeleteBannerImage()
      }}
      title='Delete Banner Image'
      type='button'
    >
      {pending ? <Loader className='animate-spin' /> : <Trash />}
    </button>
  )
}
