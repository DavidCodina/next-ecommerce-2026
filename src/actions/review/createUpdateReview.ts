'use server'

import { prisma } from '@/lib/db/prisma'
import { codes, formatZodErrors, serializeData } from '@/utils'
import { getServerSession } from '@/server-utils'
import { CreateReviewSchema } from '@/lib/validators'

import type { CreateReviewSchemaInput, Review } from '@/types'

/* ========================================================================

======================================================================== */
// # Have AI review this.

export async function createUpdateReview(input: CreateReviewSchemaInput) {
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
            Validate 
    ====================== */
    // Validate and store the review

    const inputValidationResult = CreateReviewSchema.safeParse({
      title: input.title,
      description: input.description,
      productId: input.productId,
      userId: input.userId,
      rating: input.rating
    })

    const { data: validatedReview, error: reviewError, success: reviewSuccess } = inputValidationResult

    if (reviewSuccess === false) {
      const formattedZodErrors = formatZodErrors(reviewError)
      return {
        code: codes.BAD_REQUEST,
        data: null,
        errors: formattedZodErrors,
        message: 'Invalid data.',
        success: false
      }
    }

    /* ======================
    Product Existence Check
    ====================== */

    const product = await prisma.product.findFirst({
      where: { id: validatedReview.productId }
    })

    if (!product) {
      return {
        code: codes.NOT_FOUND,
        data: null,
        message: 'The associated product was not found.',
        success: false
      }
    }

    /* ======================

    ====================== */
    // Check if user already reviewed.

    const existingReview = await prisma.review.findFirst({
      where: {
        productId: validatedReview.productId,
        userId: validatedReview.userId
      }
    })

    /* ======================
          $transaction
    ====================== */

    const _transactionResult = await prisma.$transaction(async (tx) => {
      let txResult: Review | null = null

      // 1a. If the user already has a review for the associated product, then update the existing review.
      if (existingReview) {
        txResult = await tx.review.update({
          where: { id: existingReview.id },
          data: {
            title: validatedReview.title,
            description: validatedReview.description,
            rating: validatedReview.rating
          }
        })
      }

      // 1b. Otherwise create a new review.
      else {
        txResult = await tx.review.create({ data: validatedReview })
      }

      // 2. Once the review has been created/updated, get average rating.
      // In other words, get all reviews for the associated product and get
      // the rating from each, then average them.
      const averageRating = await tx.review.aggregate({
        _avg: { rating: true },
        where: { productId: validatedReview.productId }
      })

      // 3. Get number of reviews for the associated product.
      const numReviews = await tx.review.count({
        where: { productId: validatedReview.productId }
      })

      // 4. Update the rating and numReviews in product table
      await tx.product.update({
        where: { id: validatedReview.productId },
        data: {
          rating: averageRating._avg.rating || 0,
          numReviews
        }
      })

      return txResult
    })

    /* ======================
          Response
    ====================== */

    const serializedReview = serializeData(_transactionResult)

    return {
      code: codes.OK,
      data: serializedReview,
      message: 'Review created/updated successfully.',
      success: true
    }
  } catch (_err) {
    return {
      code: codes.INTERNAL_SERVER_ERROR,
      data: null,
      message: 'Internal Server Error.',
      success: false
    }
  }
}

export type CreateUpdateReviewResponse = ReturnType<typeof createUpdateReview>
export type CreateUpdateReviewResolvedResponse = Awaited<CreateUpdateReviewResponse>
export type CreateUpdateReviewData = CreateUpdateReviewResolvedResponse['data']
