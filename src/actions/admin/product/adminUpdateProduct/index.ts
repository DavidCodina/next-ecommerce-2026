'use server'

import { revalidatePath } from 'next/cache'

import { prisma } from '@/lib/db/prisma'
import { codes, formatZodErrors, serializeData } from '@/utils'
import { getServerSession } from '@/server-utils'
import { UpdateProductSchema, UUIDSchema } from '@/lib/validators'

import type { UpdateProductSchemaInput } from '@/types'

/* ========================================================================

======================================================================== */

export async function adminUpdateProduct(productId: string, input: UpdateProductSchemaInput) {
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
        Validate productId
    ====================== */

    const productIdValidationResult = UUIDSchema.safeParse(productId)

    if (!productIdValidationResult.success) {
      return {
        code: codes.BAD_REQUEST,
        data: null,
        message: 'Invalid productId.',
        success: false
      }
    }

    /* ======================
            Validation
    ====================== */
    // UpdateProductSchema is derived from CreateProductSchema, but makes
    // all values optional, and includes a .refine() that requires at least
    // one property to be passed. In practice, that makes this server action
    // behave like a PATCH rather than a PUT.

    const {
      data: zodData,
      error: zodError,
      success: zodSuccess
    } = UpdateProductSchema.safeParse({
      name: input.name,
      slug: input.slug,
      category: input.category,
      brand: input.brand,
      description: input.description,
      stock: input.stock,
      images: input.images,
      isFeatured: input.isFeatured,
      banner: input.banner,
      price: input.price
    })

    if (zodSuccess === false) {
      const formattedZodErrors = formatZodErrors(zodError)
      return {
        code: codes.BAD_REQUEST,
        data: null,
        errors: formattedZodErrors,
        message: 'Invalid data.',
        success: false
      }
    }

    /* ======================
        Update Product
    ====================== */

    const updatedProduct = await prisma.product.update({
      where: { id: productIdValidationResult.data },
      // Prisma ignores keys whose value is `undefined`, so only the fields that
      // were actually sent get updated. (`null` is NOT ignored, which is what we want for `banner`.)
      data: zodData
    })

    /* ======================
            Response
    ====================== */

    // ! In this case, the caller is '/admin/products/create' and the path
    // ! to revalidate is '/admin/products', to it makes somewhat more sense
    // ! to use revalidatePath(). However, it's probably  not needed.
    // ! Test against production build.
    revalidatePath('/admin/products')
    const serializedProduct = serializeData(updatedProduct)

    return {
      code: codes.UPDATED,
      data: serializedProduct,
      message: 'Product updated.',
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

export type AdminUpdateProductResponse = ReturnType<typeof adminUpdateProduct>
export type AdminUpdateProductResolvedResponse = Awaited<AdminUpdateProductResponse>
export type AdminUpdateProductData = AdminUpdateProductResolvedResponse['data']
