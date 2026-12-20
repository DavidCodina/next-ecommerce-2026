'use server'

import { prisma } from '@/lib/db/prisma'
import { UTApi } from 'uploadthing/server'
import { z } from 'zod'

import { codes, getFileKeyFromUrl } from '@/utils'
import { getServerSession } from '@/server-utils'
import { UUIDSchema } from '@/lib/validators'

const utapi = new UTApi()

const InputSchema = z.object({ url: z.url() })

/* ========================================================================

======================================================================== */

export const adminDeleteProductImage = async (productId: string, input: { url: string }) => {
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
        input Validation
    ====================== */

    const { data: zodData, error: _zodError, success: zodSuccess } = InputSchema.safeParse(input)

    if (zodSuccess === false) {
      return {
        code: codes.BAD_REQUEST,
        data: null,
        message: 'Invalid `url`',
        success: false
      }
    }

    /* ======================
          fileKey Check
    ====================== */

    const fileKey = getFileKeyFromUrl(zodData.url)

    if (!fileKey) {
      return {
        code: codes.BAD_REQUEST,
        data: null,
        message: 'Could not extract file key from `url`',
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
      select: { images: true }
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
          Image Check
    ====================== */

    const productImages = product.images
    const hasImage = productImages.includes(zodData.url)

    ///////////////////////////////////////////////////////////////////////////
    //
    // Should we delete if !hasImage? Also no, for the same ownership reason.
    // The URL isn't part of this product, so you have no basis for deleting the file.
    //
    // There is one legitimate scenario for wanting to. If the DB update succeeded but
    // deleteFiles failed, a retry will hit !hasImage and the file stays orphaned forever.
    // The fix is to handle the failure well the first time (below), not to loosen this check.
    //
    // The ordering (DB first, then UploadThing) is correct. The reverse order would leave
    // a broken image link on a live product if the DB update failed, which is user-visible.
    // An orphaned file is only a storage leak.
    //
    ///////////////////////////////////////////////////////////////////////////

    if (!hasImage) {
      return {
        code: codes.NOT_FOUND,
        data: null,
        message: "The url of the image to delete was not found in the product's images.",
        success: false
      }
    }

    if (productImages.length === 1) {
      return {
        code: codes.CONFLICT,
        data: null,
        message: "Deletion cancelled because it's the only remaining product image.",
        success: false
      }
    }

    /* ======================
      Product Images Update
    ====================== */

    const newImages = productImages.filter((img) => {
      return img !== zodData.url
    })

    ///////////////////////////////////////////////////////////////////////////
    //
    // Instead of doing this:
    //
    //   const updatedProduct = await prisma.product.update({
    //     where: { id: productIdValidationResult.data },
    //     data: { images: newImages }
    //   })
    //
    // Use optimistic concurrency: only update if the array hasn't changed since we last read it.
    //
    ///////////////////////////////////////////////////////////////////////////

    const { count } = await prisma.product.updateMany({
      where: {
        id: productIdValidationResult.data,
        images: { equals: productImages }
      },
      data: { images: newImages }
    })

    if (count === 0) {
      return {
        code: codes.CONFLICT,
        data: null,
        message:
          "The product's images were modified by another request during the current operation. Please try again.",
        success: false
      }
    }

    /* ======================

    ====================== */

    const deleteFiles = async () => {
      try {
        const res = await utapi.deleteFiles(fileKey)

        if (res.success === false) {
          console.error('Orphaned UploadThing file', {
            productId,
            fileKey,
            url: zodData.url,
            error: 'utapi.deleteFiles returned `success: false`.'
          })
        }

        return res
      } catch (err) {
        console.error('Orphaned UploadThing file', {
          productId,
          fileKey,
          url: zodData.url,
          error: err instanceof Error ? err.message : String(err)
        })

        return null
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

export type AdminDeleteProductImageResponse = ReturnType<typeof adminDeleteProductImage>
export type AdminDeleteProductImageResolvedResponse = Awaited<AdminDeleteProductImageResponse>
export type AdminDeleteProductImageData = AdminDeleteProductImageResolvedResponse['data']
