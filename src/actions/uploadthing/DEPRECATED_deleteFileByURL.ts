'use server'

import { UTApi } from 'uploadthing/server'
import { z } from 'zod'
import { codes, getFileKeyFromUrl, serializeData } from '@/utils'
import { getServerSession } from '@/server-utils'

const utapi = new UTApi()

const InputSchema = z.object({
  url: z.string().url('Must be a valid URL')
})

/* ========================================================================

======================================================================== */

export const deleteFileByURL = async ({ url }: { url: string }) => {
  try {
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

    const {
      data: zodData,
      error: _zodError,
      success: zodSuccess
    } = InputSchema.safeParse({
      url
    })

    if (zodSuccess === false) {
      return {
        code: codes.BAD_REQUEST,
        data: null,
        message: 'Invalid `url`',
        success: false
      }
    }

    const fileKey = getFileKeyFromUrl(zodData.url)

    if (!fileKey) {
      return {
        code: codes.BAD_REQUEST,
        data: null,
        message: 'Could not extract file key from `url`',
        success: false
      }
    }

    const result = await utapi.deleteFiles(fileKey)

    if (!result.success) {
      return {
        code: codes.INTERNAL_SERVER_ERROR,
        data: null,
        message: 'utapi.deleteFiles() failed',
        success: false
      }
    }

    const serializedResult = serializeData(result)

    return {
      code: codes.DELETED,
      data: serializedResult,
      message: 'Deleted',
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
