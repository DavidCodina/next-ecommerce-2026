'use server'

import { UTApi, UTFile } from 'uploadthing/server'

import { getServerSession } from '@/server-utils'
import { codes } from '@/utils'

// import type { UploadedFileData } from 'uploadthing/types'
// import type { ResponsePromise } from '@/types'

// type ResponseData = UploadedFileData
// type UploadImageResponsePromise = ResponsePromise<ResponseData | null>
// type UploadImage = (formData: FormData) => UploadImageResponsePromise

// Note: you must also do this in next.config.ts
// experimental: {  serverActions: { bodySizeLimit: '5mb' } }
const MAX_SIZE = 5 * 1024 * 1024 // 5 MB

const ALLOWED_TYPES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png'
}

const utapi = new UTApi() // Reads UPLOADTHING_TOKEN from the environment

/* ========================================================================
              
======================================================================== */
///////////////////////////////////////////////////////////////////////////
//
// Mirrors the `productImage` route in core.ts. UTApi uploads bypass the file router
// entirely (no middleware, no route config, no onUploadComplete), so the auth check,
// the validation, and the `product-` customId prefix are all replicated here.
//
/////////////////////////
//
// Why not use client-side UploadButton?
//
// In my experience client-side uploads seem convenient at first, but it can make syncing
// the application database and the UploadThing storage a little funky. Generally, I think
// it's better to just send everything to the server, and then let it handle things.
//
// While this is a legitimate, supported pattern, it isn't UploadThing's default.
// UploadThing is designed around client-direct uploads through the file router,
// so your server never proxies the bytes. That said, using UTApi for user-submitted
// files is common enough in apps that want everything to pass through the server.
//
// Note: next.config.ts sets bodySizeLimit: '5mb'
//
// However, setting does not guarantee that a 5 MB upload will work when deployed to Vercel.
// There are two separate limits to consider:
//
//   1. Next.js Server Actions limit — controlled by serverActions.bodySizeLimit.
//
//   2. Vercel infrastructure limit — imposed by Vercel when receiving requests
//      and forwarding them to serverless functions.
//
//      I checked the official documentation, and it explicitly confirms the 4.5 MB limit.
//      If exceeded, Vercel returns 413 FUNCTION_PAYLOAD_TOO_LARGE.
//      However, there's an important recent development: On November 20, 2026, Vercel announced
//      a public beta supporting request bodies up to 20 MiB.
//      https://vercel.com/docs/functions/limitations?utm_source=chatgpt.com#request-body-size
//
// The other issue with this approach is that you're going to be consuming more Vercel bandwidth (i.e., $$$).
//
/////////////////////////
//
// Conclusion:
//
// For maximum file size flexibility and minimum bandwidth usage, it makes the most sense to use the
// client-side upload pattern, even if it does feel conceptualy wrong. In that case, the primary downside
// is the possibility of orphaned images on UploadThing (i.g., uploaded images that are not referenced by
// any product).
//
//
// ` Presumably, the solution for this would be some kind of periodic CRON job that prunes
// ` the UploadThing storage.
//
// While uploading images makes the most sense to do on the client, deleting images can still be handled
// as a distinct server-side operation. The idea here would be to have a deleteProductImageByUrl()
// (needs productId and URL) and deleteProductBanner() (needs only productId) server action.
//
///////////////////////////////////////////////////////////////////////////

export const uploadImage = async (formData: FormData) => {
  try {
    /* ======================
              Auth
    ====================== */

    const session = await getServerSession()

    if (!session || !session.user) {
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
          Validation
    ====================== */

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
        message: `The file was ${file.size}. The limit is ${MAX_SIZE} bytes.`,
        success: false
      }
    }

    /* ======================
          UploadThing
    ====================== */
    ///////////////////////////////////////////////////////////////////////////
    //
    // customId is a property of the file (UTFile), not an upload option.
    // Same convention as tagFiles() in core.ts, so these images still
    // show up with a `product-` customId in the UploadThing dashboard.
    //
    // Note: When using the client-side UploadButton, we would set
    // endpoint='productImage' or endpoint='bannerImage' and this would show
    // up in the UploadThing Files Dashboard route column. However, in this case
    // it shows up as "Serverside Upload"
    //
    ///////////////////////////////////////////////////////////////////////////

    const utFile = new UTFile([file], file.name, {
      type: file.type,
      lastModified: file.lastModified,
      customId: `product-${crypto.randomUUID()}`
    })

    const { data, error } = await utapi.uploadFiles(utFile /* , {} */)

    if (error || !data) {
      return {
        code: codes.INTERNAL_SERVER_ERROR,
        data: null,
        message: error?.message ?? 'Upload failed.',
        success: false
      }
    }

    /* ======================
            Response
    ====================== */

    ///////////////////////////////////////////////////////////////////////////
    //
    // The data will look something like this:
    //
    //   {
    //     key: 'pjDW7miyLFWsF7tCwxAMjbRx6E93BnzkAdXsDiTvt8qhoW7P',
    //     url: 'https://utfs.io/f/pjDW7miyLFWsF7tCwxAMjbRx6E93BnzkAdXsDiTvt8qhoW7P',
    //     appUrl: 'https://utfs.io/a/c5jsg49d4r/pjDW7miyLFWsF7tCwxAMjbRx6E93BnzkAdXsDiTvt8qhoW7P',
    //     ufsUrl: 'https://c5jsg49d4r.ufs.sh/f/pjDW7miyLFWsF7tCwxAMjbRx6E93BnzkAdXsDiTvt8qhoW7P',
    //     lastModified: 1795717134439,
    //     name: 'fallback.png',
    //     size: 1179634,
    //     type: 'image/png',
    //     customId: 'product-0d9207b0-1083-421e-ab05-b8b45ac2482c',
    //     fileHash: '6e3b68e340717d8c8d983c04cc2e3cdc'
    //   }
    //
    ///////////////////////////////////////////////////////////////////////////

    return {
      code: codes.OK,
      data: data,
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

export type UploadImageResponse = ReturnType<typeof uploadImage>
export type UploadImageResolvedResponse = Awaited<UploadImageResponse>
export type UploadImageData = UploadImageResolvedResponse['data']
