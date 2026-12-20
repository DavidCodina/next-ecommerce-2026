'use server'

import { prisma } from '@/lib/db/prisma'
import { UTApi } from 'uploadthing/server'

import { codes, getFileKeyFromUrl } from '@/utils'
import { getServerSession } from '@/server-utils'
import { UUIDSchema } from '@/lib/validators'

const utapi = new UTApi()

/* ========================================================================

======================================================================== */

export const adminDeleteBannerImage = async (productId: string) => {
  try {
    /* ======================
            Auth
    ====================== */

    const session = await getServerSession()

    if (!session) {
      return {
        code: codes.UNAUTHORIZED,
        data: null,
        message: 'Unauthorized',
        success: false
      }
    }

    const isAdmin = session.user.role === 'ADMIN'
    if (!isAdmin) {
      return {
        code: codes.FORBIDDEN,
        data: null,
        message: 'Forbidden',
        success: false
      }
    }

    /* ======================
      productId Validation
    ====================== */

    const productIdValidationResult = UUIDSchema.safeParse(productId)

    if (!productIdValidationResult.success) {
      return {
        code: codes.BAD_REQUEST,
        data: null,
        message: 'Invalid `productId`.',
        success: false
      }
    }

    /* ======================
          Product Check
    ====================== */
    ///////////////////////////////////////////////////////////////////////////
    //
    // Should we delete from UploadThing if !product? No.
    // The product record is the only proof that this URL belongs to this product.
    // Without it, an admin (or a bug, or a compromised admin session) could pass
    // any valid file URL and delete a file that belongs to something else, like
    // another product or a user avatar.
    //
    // ⚠️ Orphaned files should be handled by a separate cleanup job, not as a
    // side effect of a failed lookup.
    //
    ///////////////////////////////////////////////////////////////////////////

    const product = await prisma.product.findUnique({
      where: { id: productIdValidationResult.data },
      select: { banner: true }
    })

    if (!product) {
      return {
        code: codes.NOT_FOUND,
        data: null,
        message: 'Product not found.',
        success: false
      }
    }

    /* ======================
          Banner Check
    ====================== */

    const productBanner = product.banner

    if (!productBanner) {
      return {
        code: codes.NOT_FOUND,
        data: null,
        message: 'This product has no banner to delete.',
        success: false
      }
    }

    /* ======================
          fileKey Check
    ====================== */

    const fileKey = getFileKeyFromUrl(productBanner)

    if (!fileKey) {
      return {
        code: codes.BAD_REQUEST,
        data: null,
        message: 'Could not extract file key from `url`',
        success: false
      }
    }

    /* ======================
      Product Banner Deletion
    ====================== */

    const _updatedProduct = await prisma.product.update({
      where: { id: productIdValidationResult.data },
      data: {
        banner: null,
        isFeatured: false
      }
    })

    /* ======================

    ====================== */

    const deleteFiles = async () => {
      try {
        const res = await utapi.deleteFiles(fileKey)

        if (res.success === false) {
          console.error('Orphaned UploadThing file', {
            productId,
            fileKey,
            url: productBanner,
            error: 'utapi.deleteFiles returned `success: false`.'
          })
        }
        return res
      } catch (err) {
        console.error('Orphaned UploadThing file', {
          productId,
          fileKey,
          url: productBanner,
          error: err instanceof Error ? err.message : String(err)
        })
      }
    }

    const deleteFilesResult = await deleteFiles()
    const fileWasDeleted = deleteFilesResult?.success

    ///////////////////////////////////////////////////////////////////////////
    //
    // Should a utapi.deleteFiles() failure return an error response?
    //
    //   if (!deleteFilesResult || !deleteFilesResult.success) {
    //     return {
    //       code: codes.INTERNAL_SERVER_ERROR,
    //       data: null,
    //       message: 'The image URL was deleted from the product DB record, but utapi.deleteFiles() failed.',
    //       success: false
    //     }
    //   }
    //
    // No. At this point the product record has already changed, so from the user's
    // perspective the operation succeeded. Returning success: false with a 500 has
    // real downsides:
    //
    //   - The client likely won't refresh or revalidate, so the UI still shows the deleted image.
    //   - If the user retries, they get NOT_FOUND, which is confusing.
    //
    ///////////////////////////////////////////////////////////////////////////

    /* ======================
            Response
    ====================== */

    return {
      code: codes.DELETED,
      data: null,
      message: fileWasDeleted
        ? 'Deleted'
        : 'The image URL was removed from the product, but the UploadThing deletion failed.',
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

export type AdminDeleteBannerImageResponse = ReturnType<typeof adminDeleteBannerImage>
export type AdminDeleteBannerImageResolvedResponse = Awaited<AdminDeleteBannerImageResponse>
export type AdminDeleteBannerImageData = AdminDeleteBannerImageResolvedResponse['data']
