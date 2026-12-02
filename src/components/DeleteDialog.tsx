'use client'

import { useState, useTransition } from 'react'
import { Trash } from 'lucide-react'
import { Button } from './Button'
import { AlertModal, AlertModalCancel, AlertModalProps } from './'

export type DeleteDialogProps = Omit<AlertModalProps, 'open' | 'onChange' | 'trigger' | 'footer'> & {
  onDelete?: () => Promise<void> | void
}

/* ========================================================================

======================================================================== */

export const DeleteDialog = ({ onDelete, title = 'Confirm Deletion', ...otherProps }: DeleteDialogProps) => {
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()

  /* ======================
        handleDelete()
  ====================== */

  const handleDelete = () => {
    startTransition(async () => {
      await onDelete?.()
      setOpen(false)
    })
  }

  /* ======================
           footer
  ====================== */

  const footer = (
    <>
      <AlertModalCancel asChild>
        <Button className='min-w-22' type='button' size='sm' variant='neutral'>
          Cancel
        </Button>
      </AlertModalCancel>

      <Button
        loading={isPending}
        className='min-w-22'

        leftSection={<Trash />}
        onClick={handleDelete}
        size='sm'
        type='button'
        variant='destructive'
      >
        {isPending ? 'Deleting...' : 'Delete'}
      </Button>
    </>
  )

  /* ======================
          return
  ====================== */

  return (
    <AlertModal
      title={title}
      footerClassName='justify-end'
      {...otherProps}
      open={open}
      onChange={setOpen}
      trigger={
        <Button loading={isPending} leftSection={<Trash />} variant='destructive' size='xs'>
          Delete
        </Button>
      }
      footer={footer}
    />
  )
}

/* 
Usage:

'use client'

import { deleteOrderById } from '@/actions'
import { DeleteDialog } from '@/components/DeleteDialog'
import { toast } from 'sonner'
import type { DeleteDialogProps } from '@/components/DeleteDialog'

export const DeleteOrderDialog = ({ deleteId, ...otherProps }: DeleteDialogProps & { deleteId: string }) => {

  return (
    <DeleteDialog
      dialogClassName='w-[600px]'
      title='Confirm Order Deletion'
      children={
        <div className='flex items-center gap-2'>
          <span className='text-2xl'>⚠️</span>
          <p className='text-sm'>Are you sure? This will permanently delete the order from the database!</p>
        </div>
      }
      {...otherProps}
      onDelete={async () => {
        const { success, message } = await deleteOrderById(deleteId)
        if (success !== true) {
          toast.error(message)
        } else {
          toast.success(message)
        }
      }}
    />
  )
}
*/
