'use client'

import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

import { deleteUser } from '@/actions'
import { DeleteDialog } from '@/components/DeleteDialog'

import type { DeleteDialogProps } from '@/components/DeleteDialog'

type DeleteUserDialogProps = DeleteDialogProps & { deleteId: string }

/* ========================================================================

======================================================================== */

export const DeleteUserDialog = ({ deleteId, ...otherProps }: DeleteUserDialogProps) => {
  const router = useRouter()

  /* ======================
          return
  ====================== */

  return (
    <DeleteDialog
      dialogClassName='w-[600px]'
      title='Confirm User Deletion'
      children={
        <div className='flex items-center gap-2'>
          <span className='text-2xl'>⚠️</span>
          <p className='text-sm'>Are you sure? This will permanently delete the user from the database!</p>
        </div>
      }
      {...otherProps}
      onDelete={async () => {
        const { success, message } = await deleteUser(deleteId)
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
