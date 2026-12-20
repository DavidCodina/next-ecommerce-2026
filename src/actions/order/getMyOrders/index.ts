'use server'
// import { z } from 'zod'

import { prisma } from '@/lib/db/prisma'
import { codes, serializeData } from '@/utils'
import { getServerSession } from '@/server-utils'

/* ========================================================================

======================================================================== */
// Todo: validate limit and page

export const getMyOrders = async ({ limit = Infinity, page = 1 }: { limit?: number; page: number }) => {
  // Ultimately, this shouldn't be necessary after the Zod validation is implemented.
  // However, at present this is still a good idea failsafe to have.
  limit = typeof limit === 'number' && !isNaN(limit) ? limit : Infinity
  page = typeof page === 'number' && !isNaN(page) ? page : 1

  try {
    const session = await getServerSession()

    if (!session) {
      return {
        code: codes.UNAUTHORIZED,
        data: null,
        message: 'User must be authenticated.',
        success: false
      }
    }

    // ⚠️ Gotcha: count and orders can disagree (race condition)
    // Those are two separate queries. If an order is created or deleted between them,
    // count and orders can be out of sync, so you might briefly show a “next page” that’s empty.
    // Wrapping them in prisma.$transaction([count, findMany]) narrows this, though for an order
    // history list it’s usually not worth worrying about beyond that.

    const count = await prisma.order.count({
      where: { userId: session?.user?.id }
    })

    /* ======================
          pagination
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

    const orders = await prisma.order.findMany({
      where: { userId: session?.user?.id },
      // If two orders share a createdAt (bulk creation, imports, same-millisecond inserts), their relative order isn’t guaranteed, so you can get duplicates or skipped rows across pages. Add a tiebreaker:
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      // If you try to pass take:Infinity it will error out.
      take: limit !== Infinity ? limit : undefined,
      skip: limit !== Infinity ? startIndex : undefined
    })

    const serializedOrders = serializeData(orders)

    return {
      code: codes.OK,
      data: {
        count: count,
        orders: serializedOrders,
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

export type GetMyOrdersResponse = ReturnType<typeof getMyOrders>
export type GetMyOrdersResolvedResponse = Awaited<GetMyOrdersResponse>
export type GetMyOrdersResolvedResponseData = GetMyOrdersResolvedResponse['data']
