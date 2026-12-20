'use server'

import { prisma } from '@/lib/db/prisma'
import { codes, serializeData } from '@/utils'

/* ========================================================================

======================================================================== */

export const getProductCategories = async () => {
  try {
    const data = await prisma.product.groupBy({
      by: ['category'],
      _count: true
    })

    const serializedData = serializeData(data)

    return {
      code: codes.OK,
      data: serializedData,
      message: 'Success',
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

export type GetProductCategoriesResponse = ReturnType<typeof getProductCategories>
export type GetProductCategoriesResolvedResponse = Awaited<GetProductCategoriesResponse>
export type GetProductCategoriesResolvedResponseData = GetProductCategoriesResolvedResponse['data']
