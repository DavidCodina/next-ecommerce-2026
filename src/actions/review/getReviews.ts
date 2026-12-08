'use server'

import { prisma } from '@/lib/db/prisma'
import { codes, serializeData } from '@/utils'

/* ========================================================================

======================================================================== */
// Rather than explicitly creating all the types form the server action,
// it may actually be better to let TypeScript naturally infer everything.
// This works well because Prisma is already typed. Otherwise, it becomes
// tedious to create the specific typings when you have an `include` statement.

export async function getReviews(productId: string) {
  try {
    const data = await prisma.review.findMany({
      where: {
        productId: productId
      },
      include: {
        user: {
          select: {
            name: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    const reviews = serializeData(data)

    return {
      code: codes.OK,
      data: reviews,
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

// It's actually better to infer types AFTER the server action is defined.
export type GetReviewsResponse = ReturnType<typeof getReviews>
export type GetReviewsResolvedResponse = Awaited<GetReviewsResponse>
export type GetReviewsData = GetReviewsResolvedResponse['data']
