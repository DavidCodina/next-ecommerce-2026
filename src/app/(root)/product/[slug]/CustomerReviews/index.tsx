'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AlertCircle, Info } from 'lucide-react'
//  import { toast } from 'sonner'

import { ReviewFormModal } from './ReviewFormModal'
import { Alert } from '@/components'
import { Review } from './Review'

import type { GetReviewsResolvedResponse } from '@/actions'

type CusomerReviewsProps = {
  userId: string | undefined
  productId: string
  productSlug: string
  reviewsResponse: GetReviewsResolvedResponse
}

/* ========================================================================

======================================================================== */
// # Ask AI about this reviewsResponse as prop pattern?
// # Is it risky if the Network goes down?

export const CustomerReviews = ({ reviewsResponse, userId, productId, productSlug }: CusomerReviewsProps) => {
  const router = useRouter()

  const { data: reviews, message: reviewsMessage, success: reviewsSuccess } = reviewsResponse

  const reviewsError =
    reviewsSuccess === true ? '' : typeof reviewsMessage === 'string' ? reviewsMessage : 'Unable to get reviews.'

  /* ======================
        renderHeader()
  ====================== */

  const renderHeader = () => {
    const header = <h2 className='text-primary text-2xl font-bold'>Customer Reviews</h2>

    if (userId) {
      return (
        <div className='mb-4 flex flex-wrap items-start justify-between'>
          {header}

          <ReviewFormModal
            userId={userId}
            productId={productId}
            onSubmitted={() => {
              router.refresh()
            }}
          />
        </div>
      )
    }

    return (
      <div>
        {header}

        <p className='mb-4'>
          Please{' '}
          <Link className='text-primary font-medium underline' href={`/login?callbackUrl=/product/${productSlug}`}>
            sign in
          </Link>{' '}
          to write a review.
        </p>
      </div>
    )
  }

  /* ======================
      renderReviews()
  ====================== */

  const renderReviews = () => {
    // If there's no error, then reviews should always be an array.
    // The one possible exception to this is possibly if the network is down.

    if (reviewsError || !Array.isArray(reviews)) {
      return (
        <Alert
          // # Add try again functionality... In this case, it would be router.refresh()
          leftSection={<AlertCircle className='size-6' />}
          className='items-center'
          variant='destructive'
        >
          <span className=''>Unable to get reviews....</span>
        </Alert>
      )
    }

    if (reviews.length === 0) {
      return (
        <Alert leftSection={<Info className='size-6' />} className='items-center'>
          <span className=''>This product has no reviews yet...</span>
        </Alert>
      )
    }

    return (
      <div className='flex flex-col gap-3'>
        {reviews.map((review) => {
          return <Review key={review.id} review={review} />
        })}
      </div>
    )
  }

  /* ======================
          return
  ====================== */

  return (
    <div className='bg-card border-primary rounded-lg border p-4 shadow-sm'>
      {renderHeader()}
      {renderReviews()}
    </div>
  )
}
