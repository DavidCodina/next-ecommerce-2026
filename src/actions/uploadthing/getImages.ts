'use server'

import 'server-only'

import { UTApi } from 'uploadthing/server'
import { codes } from '@/utils'
import { getServerSession } from '@/server-utils/getServerSession'

const utapi = new UTApi()
const PAGE_SIZE = 500
// const IMAGE_EXTENSIONS = /\.(png|jpe?g|gif|webp|avif|svg)$/i

/* ========================================================================

======================================================================== */
// ^ Currently this is just for manual testing during development.

// [
//   {
//     id: 'ab92b10d-ee2c-43dc-9d57-46e4c664b21c',
//     customId: 'banner-11b0ce61-30c4-4dc9-810f-572e9088253d',
//     key: 'pjDW7miyLFWs5ZeTjfFzVFQyDqRjcAtGw6U0WxSIXLb7k3pP',
//     name: 'acme-banner.png',
//     size: 1887267,
//     status: 'Uploaded',
//     uploadedAt: 1795558487000
//   },
//   {
//     id: 'eb1dc7c0-84df-4602-8907-feda22161a0a',
//     customId: 'product-94f094dc-f279-4484-801c-40d139734449',
//     key: 'pjDW7miyLFWsjKTvjYkgqCaBpWdm3h18oGN5k9YcewFVXJlK',
//     name: 'fallback.png',
//     size: 1179634,
//     status: 'Uploaded',
//     uploadedAt: 1795558454000
//   }
// ]

export const getImages = async () => {
  const allFiles = []
  let offset = 0
  let hasMore = true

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

    // listFiles is paginated, so loop until everything is fetched
    while (hasMore) {
      const res = await utapi.listFiles({ limit: PAGE_SIZE, offset })
      allFiles.push(...res.files)
      hasMore = res.hasMore
      offset += res.files.length
      if (res.files.length === 0) break // safety against infinite loop
    }

    // const imageFiles = allFiles.filter((file) => file.status === 'Uploaded' && IMAGE_EXTENSIONS.test(file.name))

    return {
      code: codes.OK,
      data: allFiles,
      message: 'OK',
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

export type GetImagesResponse = ReturnType<typeof getImages>
export type GetImagesResolvedResponse = Awaited<GetImagesResponse>
export type GetImagesData = GetImagesResolvedResponse['data']
