// ❌ 'use server'
import 'server-only'

import { prisma } from '@/lib/db/prisma'
import { codes, serializeData } from '@/utils'

/* ======================

====================== */

export async function getProductBySlug(slug: string) {
  /* ======================
    productId Validation
  ====================== */

  try {
    const product = await prisma.product.findFirst({
      where: { slug: slug }
    })

    const serializedDProduct = serializeData(product)

    return {
      code: codes.OK,
      data: serializedDProduct,
      message: 'Internal Server Error.',
      success: false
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

export type GetProductBySlugResponse = ReturnType<typeof getProductBySlug>
export type GetProductBySlugResolvedResponse = Awaited<GetProductBySlugResponse>
export type GetProductBySlugResolvedResponseData = GetProductBySlugResolvedResponse['data']
