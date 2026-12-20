'use server'

import { revalidatePath } from 'next/cache'

import { prisma } from '@/lib/db/prisma'
import { codes, formatZodErrors, serializeData } from '@/utils'
import { getServerSession } from '@/server-utils'
import { CreateProductSchema } from '@/lib/validators'

import type { CreateProductSchemaInput } from '@/types'

/* ========================================================================

======================================================================== */

export async function adminCreateProduct(input: CreateProductSchemaInput) {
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
          Validations
    ====================== */

    const {
      data: zodData,
      error: zodError,
      success: zodSuccess
    } = CreateProductSchema.safeParse({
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
         Create Product
    ====================== */

    const createdProduct = await prisma.product.create({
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
    const serializedProduct = serializeData(createdProduct)

    return {
      code: codes.CREATED,
      data: serializedProduct,
      message: 'Product created.',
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

export type AdminCreateProductResponse = ReturnType<typeof adminCreateProduct>
export type AdminCreateProductResolvedResponse = Awaited<AdminCreateProductResponse>
export type AdminCreateProductData = AdminCreateProductResolvedResponse['data']
