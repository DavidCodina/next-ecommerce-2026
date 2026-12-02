'use client'

// https://docs.uploadthing.com/getting-started/appdir#create-the-upload-thing-components
// https://docs.uploadthing.com/api-reference/react

import { generateUploadButton, generateUploadDropzone, generateReactHelpers } from '@uploadthing/react'
import type { OurFileRouter } from '@/app/api/uploadthing/core'

/* ========================================================================

======================================================================== */

/* In general, you should prefer the useUploadThing() hook over UploadButton.
The problbem with UploadButton is it uploads immediately. On the other hand,
with useUploadThing() one can defer the uploading until the handleSubmit is
triggered.

Usage Example

<UploadButton
  config={{ cn }}
  appearance={{
    button: `
    size-auto min-w-60 px-2 py-1 font-semibold
    data-[state=ready]:bg-primary
    data-[state=disabled]:bg-primary/65
    data-[state=readying]:bg-primary/65
    data-[state=uploading]:bg-primary
    data-[state=uploading]:after:bg-primary
    focus-within:ring-2 focus-within:ring-primary
    `
  }}

  content={{
    button(arg) {
      const { ready, isUploading } = arg
      if (ready && !isUploading) return 'Choose Product Image'
      return undefined // fall back to the defaults
    }
  }}

  endpoint='productImage'
  ///////////////////////////////////////////////////////////////////////////
  //
  // ⚠️ No need for this:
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
  // The image's customId is being set in core.ts
  //
  //   return { userId: user.id, [UTFiles]: tagFiles(files, 'product') }
  //
  ///////////////////////////////////////////////////////////////////////////
  onClientUploadComplete={(res) => {
    const firstObject = res[0]
    const isImageData =
      firstObject && typeof firstObject === 'object' && 'key' in firstObject && 'ufsUrl' in firstObject

    if (isImageData) {
      setImageDataArray((prev) => {
        return [...prev, ...res]
      })
    }
  }}
  onUploadError={(err: Error) => {
    toast.error(err.message)
  }}
/>
*/

export const UploadButton = generateUploadButton<OurFileRouter>()

export const UploadDropzone = generateUploadDropzone<OurFileRouter>()

///////////////////////////////////////////////////////////////////////////
//
// https://docs.uploadthing.com/api-reference/react#use-upload-thing
// This hook provides a function to start uploading, an isUploading state,
// and the permittedFileInfo which gives information about what file types,
// sizes and counts are allowed by the endpoint.
//
// The first parameter is the route endpoint to upload to, and the second parameter is an options object:
//
//   useUploadThing((routeRegistry) => routeRegistry.routeEndpoint, { ... })
//
///////////////////////////////////////////////////////////////////////////
export const { useUploadThing } = generateReactHelpers<OurFileRouter>()
