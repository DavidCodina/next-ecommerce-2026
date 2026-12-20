'use server'

import { prisma } from '@/lib/db/prisma'
import { codes, serializeData } from '@/utils'
import { getServerSession } from '@/server-utils'

/* ========================================================================

======================================================================== */
// Rather than explicitly creating all the types for the server action,
// it may actually be better to let TypeScript naturally infer everything.
// This works well because Prisma is already typed. Otherwise, it becomes
// tedious to create the specific typings when you have an `include` statement.

export const getUserReviewByProductId = async (productId: string) => {
  try {
    /* ======================
            Auth
    ====================== */

    const session = await getServerSession()

    if (!session) {
      return {
        code: codes.UNAUTHORIZED,
        data: null,
        message: 'User must be authenticated.',
        success: false
      }
    }

    /* ======================
           Query
    ====================== */

    const review = await prisma.review.findFirst({
      where: {
        productId,
        userId: session?.user?.id
      }
    })

    /* ======================
      Review Existence Check
    ====================== */
    // This is an entirely possible outcome when calling from within
    // src/app/(root)/product/[slug]/ReviewFormModal/ReviewFrom.tsx
    // It's up to the client to handle it gracefully and NOT treat it
    // as an error from a UI perspective. On the other hand, it's still
    // appropriate to send back a 404-like response here.

    if (!review) {
      return {
        code: codes.NOT_FOUND,
        data: null,
        message: `No review was found for this user.`,
        success: true
      }
    }

    /* ======================
            Response
    ====================== */

    const serializedReview = serializeData(review)

    return {
      code: codes.OK,
      data: serializedReview,
      message: `Success.`,
      success: true
    }
  } catch (_err) {
    return {
      code: codes.INTERNAL_SERVER_ERROR,
      data: null,
      success: false,
      message: 'Server error.'
    }
  }
}

export type GetUserReviewByProductIdResponse = ReturnType<typeof getUserReviewByProductId>
export type GetUserReviewByProductIdResolvedResponse = Awaited<GetUserReviewByProductIdResponse>
export type GetUserReviewByProductIdData = GetUserReviewByProductIdResolvedResponse['data']
