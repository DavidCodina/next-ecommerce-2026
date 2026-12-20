'use client'

import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

import { adminDeleteProductById } from '@/actions'
import { DeleteDialog } from '@/components/DeleteDialog'
import type { DeleteDialogProps } from '@/components/DeleteDialog'

type DeleteProductDialogProps = DeleteDialogProps & { deleteId: string }

/* ========================================================================

======================================================================== */

export const DeleteProductDialog = ({ deleteId, ...otherProps }: DeleteProductDialogProps) => {
  const router = useRouter()

  /* ======================
          return
  ====================== */

  return (
    <DeleteDialog
      dialogClassName='w-[600px]'
      title='Confirm Product Deletion'
      children={
        <div className='flex items-center gap-2'>
          <span className='text-2xl'>⚠️</span>
          <p className='text-sm'>Are you sure? This will permanently delete the product from the database!</p>
        </div>
      }
      {...otherProps}
      onDelete={async () => {
        const { success, message } = await adminDeleteProductById(deleteId)
        if (success !== true) {
          toast.error(message)
        } else {
          toast.success(message)
          // Refresh current route to get new RSC payload with fresh data.
          router.refresh()
        }
      }}
    />
  )
}
