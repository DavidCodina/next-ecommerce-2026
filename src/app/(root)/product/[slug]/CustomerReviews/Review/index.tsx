'use client'

import { Calendar, User } from 'lucide-react'

import { formatDateTime } from '@/utils/formatDateTime'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components'
import { Rating } from '@/components/product/Rating'

import type { GetReviewsData } from '@/actions'

type Reviews = NonNullable<GetReviewsData>

// Why are we not just getting the Review type from '@/types' ?
// Because in this case, the reviews from getReviews() server action
// include a partial user: { name }. By deriving the it from the
// server action types, we have a more accurate type.
type ReviewProps = {
  review: Reviews[number]
}

/* ========================================================================

======================================================================== */

export const Review = ({ review }: ReviewProps) => {
  /* ======================
          return
  ====================== */

  return (
    <Card className='bg-card-accented shadow-sm'>
      <CardHeader>
        <CardTitle className='text-primary'>{review.title}</CardTitle>

        <CardDescription>{review.description}</CardDescription>
      </CardHeader>

      <CardContent>
        <div className='flex flex-wrap'>
          <Rating value={review.rating} />

          <div className='text-muted-foreground ml-auto flex gap-4 text-sm'>
            <div className='flex items-center'>
              <User className='text-primary mr-1 size-4' />
              {review.user ? review.user.name : 'User'}
            </div>

            <div className='flex items-center'>
              <Calendar className='text-primary mr-1 size-4' />
              {formatDateTime(new Date(review.createdAt)).dateTime}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
