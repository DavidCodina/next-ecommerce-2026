'use client'

import React, { useState } from 'react'
import { toast } from 'sonner'
import { Button, Input } from '@/components'
import { uploadImage } from './uploadImage'

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png']

/* ========================================================================

======================================================================== */
///////////////////////////////////////////////////////////////////////////
//
// Image Preview Approaches:
//
// 1. URL.createObjectURL(file)
//
//   Pros:
//   - Synchronous, so there is no onload callback and no race conditions to guard against.
//   - Very fast and memory-efficient, because it just points at the file the browser already holds instead of copying it.
//   - Scales well to large files (video, big images) with no base64 bloat.
//   - Less code.
//
//   Cons:
//   - You must call URL.revokeObjectURL() when done, or the file stays in memory until the page unloads.
//   - In React, that usually means a useEffect with a cleanup function.
//   - The result is a blob: URL that only works in the current browser session. You can't persist it, send it to a server, or reuse it after a reload.
//
// 2. FileReader.readAsDataURL(file)
//
//   Pros:
//   - Produces a self-contained base64 data: URL string, so there is nothing to revoke.
//   - The string can be stored, sent in a JSON payload, or reused later, since it isn't tied to the page's lifetime.
//   - Works the same in very old browsers.
//
//   Cons:
//   - Asynchronous, so you need onload/onerror handlers and must guard against a slow read finishing after a newer file was picked (hence the abort() logic).
//   - The base64 string is about 33% larger than the file, and the full contents are held in JS memory as a string.
//   - Slower for large files, since it has to read and encode everything.
//   - More code for the same visual result.
//
// Rule of thumb: use createObjectURL when you only need to display the file (most previews), and use FileReader when you
// need the file's contents as a string you'll keep or transmit. For your case, a temporary preview capped at 4MB, either
// works fine. The FileReader approach costs a bit more code but spares you the revoke bookkeeping, which is a reasonable trade.
//
///////////////////////////////////////////////////////////////////////////

export const UploadImageDemo = () => {
  const [isSubmitting, setIsSubmitting] = useState(false)

  const [file, setFile] = useState<File>()
  // const [fileValue, setFileValue] = useState('')
  const [fileError, setFileError] = useState('')
  const [fileTouched, setFileTouched] = useState(false)
  const fileRef = React.useRef<HTMLInputElement>(null)

  const [previewUrl, setPreviewUrl] = useState('')
  const readerRef = React.useRef<FileReader | null>(null)

  /* ======================
      clearPreview()
====================== */

  const clearPreview = () => {
    // abort() is a no-op if the reader has already finished.
    // If a read is still in progress, this prevents a stale
    // onload from overwriting a newer selection.
    readerRef.current?.abort()
    readerRef.current = null
    setPreviewUrl('')
  }

  /* ======================
    generatePreview()
====================== */

  const generatePreview = (selectedFile?: File) => {
    clearPreview()

    // Only preview files that are actually allowed images.
    if (!selectedFile || !ALLOWED_MIME_TYPES.includes(selectedFile.type)) {
      return
    }

    const reader = new FileReader()
    readerRef.current = reader

    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPreviewUrl(reader.result)
      }
    }

    reader.onerror = () => {
      setPreviewUrl('')
    }

    reader.readAsDataURL(selectedFile)
  }

  /* ======================
          useEffect()
  ====================== */

  // Abort any in-flight read if the component unmounts.
  React.useEffect(() => {
    return () => {
      readerRef.current?.abort()
    }
  }, [])

  /* ======================
      validateFile()
  ====================== */

  const validateFile = (value?: File | '') => {
    value = typeof value !== 'undefined' ? value : file
    let error = ''

    if (value === '') {
      error = 'Required'
      setFileError(error)
      return error
    }

    if (!(value instanceof File)) {
      error = 'Invalid type'
      setFileError(error)
      return error
    }

    if (!ALLOWED_MIME_TYPES.includes(value.type)) {
      error = 'Only JPEG and PNG images are allowed'
      setFileError(error)
      return error
    }

    // Example check: limit file size to 5MB
    if (value.size > 4 * 1024 * 1024) {
      console.log('size:', value.size)
      error = 'File size must be less than 4MB'
      setFileError(error)
      return error
    }

    setFileError('')
    return ''
  }

  /* ======================
        validate()
  ====================== */

  const validate = () => {
    const errors: string[] = []

    const touchers: React.Dispatch<React.SetStateAction<boolean>>[] = [setFileTouched]

    touchers.forEach((toucher) => {
      toucher(true)
    })

    const validators: (() => string)[] = [validateFile]

    validators.forEach((validator) => {
      const error = validator()
      if (error) {
        errors.push(error)
      }
    })

    // Return early if errors
    if (errors.length >= 1) {
      return { isValid: false, errors: errors }
    }

    return { isValid: true, errors: null }
  }

  /* ======================
      handleSubmit()()
  ====================== */

  const handleSubmit = async (e: any) => {
    e.preventDefault()

    const { isValid } = validate()

    if (!isValid) {
      toast.error('Unable to submit the form!')
      return
    }

    setIsSubmitting(true)

    try {
      const formData = new FormData()
      formData.append('image', file as File)

      const {
        // data,
        message,
        success
      } = await uploadImage(formData)

      if (success !== true) {
        toast.error(message || 'Unable to upload the image')
        return
      }

      toast.success('Form validation success!')

      setFile(undefined)
      setFileError('')
      setFileTouched(false)
      clearPreview()

      // Again, we could do this: setFileValue('')
      // But, it's still preferable to use a ref. Resetting the
      // value property actually resets the FileList, which
      // may seem unintuitive, but it works.
      if (fileRef.current) {
        fileRef.current.value = ''
      }
    } catch (err) {
      console.log(err)
      toast.error('Unable to submit the form!')
    } finally {
      setIsSubmitting(false)
    }
  }

  /* ======================
      renderFileInput()
  ====================== */

  const renderFileInput = () => {
    return (
      <Input
        labelProps={{
          children: 'Picture',
          labelRequired: true
        }}

        inputProps={{
          error: fileError,

          id: 'picture',

          name: 'picture',
          onBlur: (e) => {
            const currentTarget = e.currentTarget
            const fileOrUndefined = e.target.files?.[0]

            setTimeout(() => {
              // For file inputs, run an extra check to avoid executing blur logic
              // on file browser open.  Strangely, even though a blur occurs when
              // the computer's file browser opens, the activeElement is still the
              // input element. This seems to be true regardless of whether or not
              // this logic is wrapped in a setTimeout (i.e., new macrotask), so
              // setTimeout is likely not necessary.
              const activeElement = document.activeElement

              if (activeElement === currentTarget) {
                return
              }

              if (!fileTouched) {
                setFileTouched(true)
              }

              validateFile(fileOrUndefined || '')
            }, 0)
          },
          onChange: (e) => {
            const fileOrUndefined = e.target.files?.[0]

            // Gotcha: Don't do this: if (file){ setFile(file) }
            // That will allow the user to open the computer's file browser,
            // then cancel out, thereby clearing the file, but the file state
            // will now be out of sync.
            setFile(fileOrUndefined)
            // setFileValue(e.target.value)
            generatePreview(fileOrUndefined)

            if (fileTouched) {
              // In this case, we want to pass '' and not undefined.
              // This is important for how the current validateFile() function works.
              validateFile(fileOrUndefined || '')
            }
          },
          ref: fileRef,
          touched: fileTouched,
          type: 'file'
          ///////////////////////////////////////////////////////////////////////////
          //
          // https://legacy.reactjs.org/docs/forms.html#the-file-input-tag
          // "Because its value is read-only, it is an uncontrolled component in React."
          //
          // https://legacy.reactjs.org/docs/uncontrolled-components.html#the-file-input-tag
          // In React, an <input type="file" /> is always an uncontrolled component because
          // its value can only be set by a user, and not programmatically.
          //
          // File inputs are never controlled! However, this means you need
          // to use a ref to remove e.target.files when resetting the form.
          //
          // Technically, you can create additional `fileValue` state that actually tracks the
          // fileValue (i.e., not the FileList), then you could do setFileValue('') in the
          // handleSubmit() when resetting the form.
          //
          //   value={fileValue}
          //
          // The argument against this approach is that it may work in many modern browsers, but overall
          // could be inconsistent.
          //
          // The "don't control file inputs" advice is largely based on historical browser behaviors,
          // but modern browsers have become much more consistent. The original concerns stemmed from
          // browsers like:
          //
          //   - Internet Explorer (pre-IE10)
          //   - Very old versions of Firefox and Chrome (pre-2012)
          //
          // In any case, if a user has an old browser, in this app we've got bigger problems because
          // Tailwind v4 will fail. That said, it's still a good idea to stick to the ref approach.
          //
          ///////////////////////////////////////////////////////////////////////////
          // ❌ value:file
        }}
      />
    )
  }

  /* ======================
          return
  ====================== */

  return (
    <>
      <form
        className='bg-card mx-auto max-w-200 space-y-6 rounded-xl border p-6 shadow'
        onSubmit={(e) => {
          e.preventDefault()
        }}
        noValidate
      >
        {renderFileInput()}

        {previewUrl && (
          <img
            src={previewUrl}
            alt='Selected image preview'
            className='mx-auto max-h-64 rounded-md border object-contain'
          />
        )}

        <Button loading={isSubmitting} className='flex w-full' type='button' variant='success' onClick={handleSubmit}>
          {isSubmitting ? 'Submitting...' : 'Submit'}
        </Button>
      </form>
    </>
  )
}
