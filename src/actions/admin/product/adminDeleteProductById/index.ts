'use server'

import { prisma } from '@/lib/db/prisma'
import { UTApi } from 'uploadthing/server'

import { codes, getFileKeyFromUrl } from '@/utils'
import { getServerSession } from '@/server-utils'
import { UUIDSchema } from '@/lib/validators'

const utapi = new UTApi()

/* ========================================================================

======================================================================== */
// ⚠️ This is probably a feature you don't want in a production app.
// Not even admins should be allowed to delete products. From a business
// perspective that could be bad. Instead, mark the product as archived,
// or move it to a archived_products table.

export async function adminDeleteProductById(productId: string) {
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

    /* ======================
         Existence Check.
    ====================== */
    ///////////////////////////////////////////////////////////////////////////
    //
    // If you don't do this, then the product.delete() call
    // would simply error out, and you'd get a more generic code/message.
    //
    // DELETE-style operations are usually treated as idempotent,
    // so calling it twice leaves the system in the same end state.

    // It's not wrong to do this as an alternative, but there should be some
    // practical reason why this is necessary.
    //
    //   if (!productExists) {
    //     return {
    //       code: codes.NOT_FOUND,
    //       data: null,
    //       message: 'Product not found.',
    //       success: false
    //     }
    //   }
    //
    ///////////////////////////////////////////////////////////////////////////

    const productExists = await prisma.product.findFirst({
      where: { id: validatedProductId }
    })

    if (!productExists) {
      return {
        code: codes.DELETED,
        data: null,
        message: 'Product to delete not found.',
        success: true
      }
    }

    /* ======================
          Deletion
    ====================== */

    const deletedProduct = await prisma.product.delete({ where: { id: validatedProductId } })

    /* ======================
      UploadThing Deletion
    ====================== */
    // Image files are deleted from UploadThing after the DB record is deleted.
    // The DB delete happens first, so a cleanup failure can only leak storage, never leave
    // a live product with broken image links. Cleanup failures are logged and reported in
    // the response message, but they do not turn a successful delete into an error.

    // Collect image URLs from the deleted record. The filter here is a little defensive, but doesn't hurt.
    const imageURLs: string[] = Array.isArray(deletedProduct.images)
      ? deletedProduct.images.filter((url): url is string => typeof url === 'string')
      : []

    const fileKeys = imageURLs.map((url) => getFileKeyFromUrl(url)).filter((f) => f !== null)
    const bannerFileKey = typeof deletedProduct.banner === 'string' ? getFileKeyFromUrl(deletedProduct.banner) : null

    if (bannerFileKey) {
      fileKeys.push(bannerFileKey)
    }

    // # Note: If you have images from images/sample-products in the images array, this could lead to errors
    // # ["/images/sample-products/p5-1.jpg", "/images/sample-products/p5-2.jpg"]
    // # Test this and add some kind of fix here.

    const deleteFiles = async () => {
      try {
        const res = await utapi.deleteFiles(fileKeys)
        return res
      } catch (_err) {
        return null
      }
    }

    const deleteFilesResult = await deleteFiles()
    const filesWereDeleted = deleteFilesResult?.success

    /* ======================
            Response
    ====================== */

    return {
      code: codes.DELETED,
      data: null,
      message: filesWereDeleted
        ? 'Product Deleted'
        : 'Product deleted, but the UploadThing deletion was not successful.',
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

export type AdminDeleteProductByIdResponse = ReturnType<typeof adminDeleteProductById>
export type AdminDeleteProductByIdResolvedResponse = Awaited<AdminDeleteProductByIdResponse>
export type AdminDeleteProductByIdData = AdminDeleteProductByIdResolvedResponse['data']
