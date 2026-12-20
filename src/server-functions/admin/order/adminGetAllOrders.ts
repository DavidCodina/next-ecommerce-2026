// ❌ 'use server'
import 'server-only'

import { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/db/prisma'
import { codes, serializeData } from '@/utils'
import { getServerSession } from '@/server-utils'

type AdminGetAllOrdersInput = {
  page: number
  limit?: number
  query?: string
}

/* ========================================================================

======================================================================== */
// Todo: validate limit and page

export const adminGetAllOrders = async ({ limit = Infinity, page = 1, query }: AdminGetAllOrdersInput) => {
  // Ultimately, this shouldn't be necessary after the Zod validation is implemented.
  // However, at present this is still a good idea failsafe to have.
  limit = typeof limit === 'number' && !isNaN(limit) ? limit : Infinity
  page = typeof page === 'number' && !isNaN(page) ? page : 1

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

    const isAdmin = session.user.role === 'ADMIN'
    if (!isAdmin) {
      return {
        code: codes.FORBIDDEN,
        data: null,
        message: 'User must be an admin.',
        success: false
      }
    }

    /* ======================
            Pagination
    ====================== */

    // ⚠️ Gotcha: count and orders can disagree (race condition).Those are two separate queries.
    // If an order is created or deleted between them, count and orders can be out of sync.
    // Wrapping them in prisma.$transaction([count, findMany])  narrows this.

    const count = await prisma.order.count()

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

    const queryFilter: Prisma.OrderWhereInput =
      query && query !== 'all'
        ? {
            user: {
              name: {
                contains: query,
                mode: 'insensitive'
              } as Prisma.StringFilter
            }
          }
        : {}

    /* ======================
            Query
    ====================== */

    const orders = await prisma.order.findMany({
      where: {
        ...queryFilter
      },

      // If two orders share a createdAt (bulk creation, imports, same-millisecond inserts), their relative order isn’t guaranteed, so you can get duplicates or skipped rows across pages. Add a tiebreaker:
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      // If you try to pass take:Infinity it will error out.
      take: limit !== Infinity ? limit : undefined,
      skip: limit !== Infinity ? startIndex : undefined,
      include: { user: { select: { name: true } } }
    })

    /* ======================
            Response
    ====================== */

    const serializedData = serializeData(orders)

    return {
      code: codes.OK,
      data: {
        count: count,
        orders: serializedData,
        nextPage,
        previousPage,
        isNextPage,
        isPreviousPage,
        pages
      },
      message: 'success',
      success: true
    }
  } catch {
    return {
      code: codes.INTERNAL_SERVER_ERROR,
      data: null,
      message: 'Internal Server Error.',
      success: false
    }
  }
}

export type AdminGetAllOrdersResponse = ReturnType<typeof adminGetAllOrders>
export type AdminGetAllOrdersResolvedResponse = Awaited<AdminGetAllOrdersResponse>
export type AdminGetAllOrdersResolvedResponseData = AdminGetAllOrdersResolvedResponse['data']
