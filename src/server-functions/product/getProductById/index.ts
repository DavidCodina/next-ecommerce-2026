// ❌ 'use server'
import 'server-only'

import { prisma } from '@/lib/db/prisma'
import { codes, serializeData } from '@/utils'
import { UUIDSchema } from '@/lib/validators'

/* ========================================================================

======================================================================== */

export async function getProductById(productId: string) {
  /* ======================
    productId Validation
  ====================== */

  const {
    data: validatedProductId,
    error: _productIdError,
    success: productIdSuccess
  } = UUIDSchema.safeParse(productId)

  if (productIdSuccess !== true) {
    return {
      code: codes.BAD_REQUEST,
      data: null,
      message: 'Invalid `productId`.',
      success: false
    }
  }

  try {
    const product = await prisma.product.findFirst({
      where: { id: validatedProductId }
    })

    if (!product) {
      return {
        code: codes.NOT_FOUND,
        data: null,
        message: 'Resource not found.',
        success: false
      }
    }

    const serializedProduct = serializeData(product)

    return {
      code: codes.OK,
      data: serializedProduct,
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

export type GetProductByIdResponse = ReturnType<typeof getProductById>
export type GetProductByIdResolvedResponse = Awaited<GetProductByIdResponse>
export type GetProductByIdResolvedResponseData = GetProductByIdResolvedResponse['data']
