'use server'

import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'

import { getServerSession } from '@/server-utils'
import { codes } from '@/utils'
import type { ResponsePromise } from '@/types'

type ResponseData = { fileName: string }
type UploadImageResponsePromise = ResponsePromise<ResponseData | null>
type UploadImage = (formData: FormData) => UploadImageResponsePromise

const UPLOAD_DIR = path.join(process.cwd(), 'src', 'uploads')

// Note: you must also do this in next.config.ts
// experimental: {  serverActions: { bodySizeLimit: '5mb' } }
const MAX_SIZE = 5 * 1024 * 1024 // 5 MB

const ALLOWED_TYPES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png'
}

// # const InputSchema = z.object({
// #   url: z.string().url('Must be a valid URL')
// # })

/* ========================================================================
              
======================================================================== */
// Todo: Eventually use Zod.

export const uploadImage: UploadImage = async (formData) => {
  const file = formData.get('image')

  if (!(file instanceof File) || file.size === 0) {
    return {
      code: codes.BAD_REQUEST,
      data: null,
      message: 'Missing the `image` File instance.',
      success: false
    }
  }

  const extension = ALLOWED_TYPES[file.type]

  if (!extension) {
    return {
      code: codes.BAD_REQUEST,
      data: null,
      message: 'Unsupported image type.',
      success: false
    }
  }

  if (file.size > MAX_SIZE) {
    return {
      code: codes.BAD_REQUEST,
      data: null,
      message: `The file was ${file.size}. The limit is ${MAX_SIZE}.`,
      success: false
    }
  }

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

    // Todo:
    // const {
    //   data: zodData,
    //   error: _zodError,
    //   success: zodSuccess
    // } = InputSchema.safeParse({
    //   url
    // })

    // if (zodSuccess === false) {
    //   return {
    //     code: codes.BAD_REQUEST,
    //     data: null,
    //     message: 'Invalid `url`',
    //     success: false
    //   }
    // }

    // Creates the folder (and any missing parents) if it doesn't exist.
    // With recursive: true, this does nothing if it already exists.
    await mkdir(UPLOAD_DIR, { recursive: true })

    // Strip the extension, then whitelist safe characters and cap the length.
    const baseName =
      path
        .parse(file.name)
        .name.replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 50) || 'image'

    // Generate our own filename; never trust the client-supplied one.

    const fileName = `${baseName}-${randomUUID()}${extension}`
    const buffer = Buffer.from(await file.arrayBuffer())

    await writeFile(path.join(UPLOAD_DIR, fileName), buffer)

    return {
      code: codes.OK,
      data: { fileName },
      message: 'Image uploaded',
      success: true
    }
  } catch (_err) {
    return {
      code: codes.INTERNAL_SERVER_ERROR,
      data: null,
      success: false,
      message: 'Server error.'
    }
  }
}
