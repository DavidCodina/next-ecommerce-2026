'use server'

import { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/db/prisma'
import { codes, serializeData } from '@/utils'
import { getServerSession } from '@/server-utils'

type Decimal = Prisma.Decimal

type SalesDataType = {
  month: string
  totalSales: number
}[]

/* ========================================================================

======================================================================== */

export const adminGetOrderSummary = async () => {
  try {
    const session = await getServerSession()

    // Authentication check
    if (!session) {
      return {
        code: codes.UNAUTHORIZED,
        data: null,
        message: 'User must be authenticated.',
        success: false
      }
    }

    // Authorization check
    const isAdmin = session.user.role === 'ADMIN'
    if (!isAdmin) {
      return {
        code: codes.FORBIDDEN,
        data: null,
        message: 'User must be an admin.',
        success: false
      }
    }

    // Get counts for each resource
    const ordersCount = await prisma.order.count()
    const productsCount = await prisma.product.count()
    const usersCount = await prisma.user.count()

    // Calculate the total sales
    const totalSales = await prisma.order.aggregate({
      _sum: { totalPrice: true }
    })

    // Get monthly sales
    const salesDataRaw = await prisma.$queryRaw<Array<{ month: string; totalSales: Decimal }>>`
    SELECT to_char(date_trunc('month', "createdAt"), 'MM/YY') AS "month",
    SUM("totalPrice") AS "totalSales"
    FROM "orders"
    GROUP BY date_trunc('month', "createdAt")
    ORDER BY date_trunc('month', "createdAt")
    `

    const salesData: SalesDataType = salesDataRaw.map((entry) => ({
      month: entry.month,
      totalSales: Number(entry.totalSales)
    }))

    // Get latest sales
    const latestSales = await prisma.order.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { name: true } }
      },
      take: 5
    })

    const data = {
      ordersCount,
      productsCount,
      usersCount,
      totalSales,
      latestSales,
      salesData
    }

    const serializedData = serializeData(data)

    return {
      code: codes.OK,
      data: serializedData,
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

export type AdminGetOrderSummaryResponse = ReturnType<typeof adminGetOrderSummary>
export type AdminGetOrderSummaryResolvedResponse = Awaited<AdminGetOrderSummaryResponse>
export type AdminGetOrderSummaryResolvedResponseData = AdminGetOrderSummaryResolvedResponse['data']
