'use server'

import { UTApi } from 'uploadthing/server'
import { z } from 'zod'

import { codes, serializeData } from '@/utils'
import { getServerSession } from '@/server-utils'

const utapi = new UTApi() // Reads UPLOADTHING_TOKEN

const InputSchema = z.object({
  customId: z.string().min(1, 'Required')
})

/* ========================================================================

======================================================================== */

export const deleteFileByCustomId = async ({ customId }: { customId: string }) => {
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
      customId
    })

    if (zodSuccess === false) {
      return {
        code: codes.BAD_REQUEST,
        data: null,
        message: 'Invalid `customId`',
        success: false
      }
    }

    const result = await utapi.deleteFiles(zodData.customId, {
      keyType: 'customId'
    })

    // The docs only type the return as `object`; it contains `success`.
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
