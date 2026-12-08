'use client'

import { useState } from 'react'
import { Star } from 'lucide-react'
import { Button, Modal } from '@/components'
import { ReviewForm } from './ReviewForm'

type ReviewFormDialogProps = {
  userId: string
  productId: string
  // Generally used on consuming side to do this: onSubmitted={reloadReviews}
  onSubmitted: () => void
}

/* ========================================================================

======================================================================== */

export const ReviewFormModal = ({ userId, productId, onSubmitted }: ReviewFormDialogProps) => {
  const [open, setOpen] = useState(false)

  /* ======================
          return
  ====================== */

  return (
    <Modal
      title='Write a Review'
      description='Share your thoughts with other customers.'
      descriptionClassName='text-sm'

      bodyClassName='static'

      open={open}
      onChange={setOpen}
      trigger={
        <Button className='min-w-25' leftSection={<Star />} size='sm'>
          Add Review
        </Button>
      }
      scrollable
      dialogClassName='w-[800px] [--modal-dialog-spacing:50px] [--modal-border-radius:24px]'
    >
      <ReviewForm
        onSubmitted={() => {
          setOpen(false)
          onSubmitted()
        }}
        productId={productId}
        userId={userId}
      />
    </Modal>
  )
}
