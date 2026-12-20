// ❌ 'use server'
import 'server-only'

import { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/db/prisma'
import { codes, serializeData } from '@/utils'

type GetAllProductsInput = {
  page: number

  limit?: number
  query?: string
  category?: string
  price?: string
  rating?: string
  sort?: string
}

/* ========================================================================

======================================================================== */
// Todo: Validate with Zod

export async function getAllProducts({
  query,
  limit = Infinity,
  page,
  category,
  price,
  rating,
  sort
}: GetAllProductsInput) {
  // Ultimately, this shouldn't be necessary after the Zod validation is implemented.
  // However, at present this is still a good idea failsafe to have.
  limit = typeof limit === 'number' && !isNaN(limit) ? limit : Infinity
  page = typeof page === 'number' && !isNaN(page) ? page : 1

  try {
    // ⚠️ Gotcha: count and products can disagree (race condition).Those are two separate queries.
    // If a product is created or deleted between them, count and products can be out of sync.
    // Wrapping them in prisma.$transaction([count, findMany])  narrows this.

    const count = await prisma.product.count()

    /* ======================
            Pagination
    ====================== */

    const startIndex = (page - 1) * limit
    const endIndex = page * limit
    const isPreviousPage = startIndex > 0
    const isNextPage = endIndex < count
    const previousPage = page > 1 ? page - 1 : null // If undefined, then it will be omitted from the JSON, so instead use null
    const hasNext = count ? page * limit < count : false
    const nextPage = hasNext ? page + 1 : null // If undefined, then it will be omitted from the JSON, so instead use null
    // Because we are using Infinity as the default limit, we need to implement the ternary.
    const pages = Math.ceil(count / limit) === 0 ? 1 : Math.ceil(count / limit)

    /* ======================
           Filters
    ====================== */

    // Query filter
    const queryFilter: Prisma.ProductWhereInput =
      query && query !== 'all'
        ? {
            name: {
              contains: query,
              mode: 'insensitive'
            } as Prisma.StringFilter
          }
        : {}

    // Category filter
    const categoryFilter = category && category !== 'all' ? { category } : {}

    // Price filter
    const priceFilter: Prisma.ProductWhereInput =
      price && price !== 'all'
        ? {
            price: {
              gte: Number(price.split('-')[0]),
              lte: Number(price.split('-')[1])
            }
          }
        : {}

    // Rating filter
    const ratingFilter =
      rating && rating !== 'all'
        ? {
            rating: {
              gte: Number(rating)
            }
          }
        : {}

    /* ======================
            Query
    ====================== */

    const products = await prisma.product.findMany({
      where: {
        ...queryFilter,
        ...categoryFilter,
        ...priceFilter,
        ...ratingFilter
      },
      orderBy:
        sort === 'lowest'
          ? { price: 'asc' }
          : sort === 'highest'
            ? { price: 'desc' }
            : sort === 'rating'
              ? { rating: 'desc' }
              : [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: limit !== Infinity ? startIndex : undefined,
      take: limit !== Infinity ? limit : undefined
    })

    /* ======================
            Response
    ====================== */

    const serializedData = serializeData(products)

    return {
      code: codes.OK,
      data: {
        count: count,
        products: serializedData,
        nextPage,
        previousPage,
        isNextPage,
        isPreviousPage,
        pages
      },
      message: 'success',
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

export type GetAllProductsResponse = ReturnType<typeof getAllProducts>
export type GetAllProductsResolvedResponse = Awaited<GetAllProductsResponse>
export type GetAllProductsResolvedResponseData = GetAllProductsResolvedResponse['data']
