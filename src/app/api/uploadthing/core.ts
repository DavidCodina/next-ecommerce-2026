// src/app/api/uploadthing/core.ts

// See docs here:
// https://docs.uploadthing.com/getting-started/appdir
// https://docs.uploadthing.com/file-routes#route-config

import { UploadThingError, UTFiles } from 'uploadthing/server'
import { createUploadthing, type FileRouter } from 'uploadthing/next'
import { getServerSession } from '@/server-utils/getServerSession'

const uploadBuilder = createUploadthing()

// customId must be unique per file, so combine a group prefix with a UUID
const tagFiles = <T extends { name: string }>(files: readonly T[], group: string) =>
  files.map((file) => ({
    ...file,
    customId: `${group}-${crypto.randomUUID()}`
  }))

/* ========================================================================

======================================================================== */

export const ourFileRouter = {
  // imageUploader: uploadBuilder({
  //   image: {
  //     maxFileSize: '4MB'
  //     // We will potentially have multiple images per product
  //     // ❌ maxFileCount: 1
  //   }
  // })
  //   .middleware(async (/*{ files, input, req} */) => {
  //     const session = await getServerSession()
  //     if (!session || !session.user) throw new UploadThingError('Unauthorized (from uploadthing middleware)')
  //     const user = session.user
  //     // Whatever is returned here is accessible in onUploadComplete as `metadata`
  //     return { userId: user.id }
  //   })
  //   .onUploadComplete(async ({ metadata /*, file, req  */ }) => {
  //     // This code RUNS ON YOUR SERVER after upload
  //     // console.log('Upload complete for userId:', metadata.userId)
  //     // console.log('file url', file.ufsUrl)
  //     return { uploadedBy: metadata.userId }
  //   }),

  /* ======================

  ====================== */
  ///////////////////////////////////////////////////////////////////////////
  //
  // Here's it's better to create separate endpoints for conceptually differentiating
  // images. Technically, it's all the same bucket, but by using different routes, we
  // can filter images better in the UploadThing dashboard. Unfortunately, if we made
  // a query for all images, there's nothing in the data to differentiate them:
  //
  //   [
  //     {
  //       id: '87322280-b11d-4dba-805e-a3f11ed7adfd',
  //       customId: null,
  //       key: 'pjDW7miyLFWsDbpYJ8bxycNKUvECgkum4qYaWoO1GLdRSrix',
  //       name: 'acme-banner.png',
  //       size: 1887267,
  //       status: 'Uploaded',
  //       uploadedAt: 1795553356000
  //     },
  //     {
  //       id: 'a6665cba-0c48-41ad-8891-f47b89e86f38',
  //       customId: null,
  //       key: 'pjDW7miyLFWsbU9r4LovmMiSXUR0xlZ4dfVLAITKEeBFwWO5',
  //       name: 'fallback.png',
  //       size: 1179634,
  //       status: 'Uploaded',
  //       uploadedAt: 1795553344000
  //     }
  //   ]
  //
  // For this reason we could use onBeforeUploadBegin prop on the UploadButton.
  //
  //   onBeforeUploadBegin={(files) => {
  //     return files.map((file) => {
  //       if (file.name.startsWith(PRODUCT_IMAGE_PREFIX)) return file
  //       const updatedFile = new File([file], `${PRODUCT_IMAGE_PREFIX}${file.name}`, {
  //         type: file.type,
  //         lastModified: file.lastModified
  //       })
  //       return updatedFile
  //     })
  //   }}
  //
  // However, a better approach is to leverage the customId.
  //
  //   {
  //     id: '2d2b522b-b3b8-4fc0-8664-8cd64e3fe33e',
  //     customId: 'product-4d73652d-6f5d-49f9-bda2-bd77abd5fce0',
  //     key: 'pjDW7miyLFWsw1ZSURXWyRmZnQfslrVN6EhSb4cXCt2DqOag',
  //     name: 'product-fallback.png',
  //     size: 1179634,
  //     status: 'Uploaded',
  //     uploadedAt: 1795557364000
  //   }
  //
  ///////////////////////////////////////////////////////////////////////////

  productImage: uploadBuilder({
    image: {
      maxFileSize: '4MB',
      maxFileCount: 3
    }
  })
    ///////////////////////////////////////////////////////////////////////////
    //
    // Note: /api/uploadthing is designated as public in the proxy.ts.
    //
    //   const isPublicRoute = nextUrl.pathname.startsWith('/api/uploadthing') || ...
    //
    // This allows UploadThing to hit the callback URL.
    //
    ///////////////////////////////////////////////////////////////////////////

    .middleware(async ({ files }) => {
      const session = await getServerSession()
      if (!session || !session.user) throw new UploadThingError('Unauthorized (from uploadthing middleware)')
      const user = session.user

      if (user.role !== 'ADMIN') throw new UploadThingError('Forbidden (from uploadthing middleware)')

      return {
        userId: user.id,
        // [UTFiles]: (FileUploadData & { customId: string; }
        [UTFiles]: tagFiles(files, 'product')
      }
    })
    .onUploadComplete(async ({ metadata }) => {
      // ⚠️ Whatever is returned here is sent to the clientside `onClientUploadComplete` callback.
      return { uploadedBy: metadata.userId }
    }),

  /* ======================

  ====================== */

  bannerImage: uploadBuilder({
    image: { maxFileSize: '4MB', maxFileCount: 1 }
  })
    .middleware(async ({ files }) => {
      const session = await getServerSession()
      if (!session || !session.user) throw new UploadThingError('Unauthorized (from uploadthing middleware)')
      const user = session.user

      if (user.role !== 'ADMIN') throw new UploadThingError('Forbidden (from uploadthing middleware)')

      return {
        userId: user.id,
        // [UTFiles]: (FileUploadData & { customId: string; }
        [UTFiles]: tagFiles(files, 'banner')
      }
    })
    .onUploadComplete(async ({ metadata }) => {
      return { uploadedBy: metadata.userId }
    })
} satisfies FileRouter

export type OurFileRouter = typeof ourFileRouter
