'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import slugify from 'slugify'
import { toast } from 'sonner'
import { Trash } from 'lucide-react'

import { useUploadThing } from '@/lib/uploadthing'
import { cn, formatZodErrors } from '@/utils'
import { createProduct } from '@/actions'
import { CreateProductFormSchema } from '@/lib/validators'
import { Button, Checkbox, Input, Textarea } from '@/components'
import { createPendingFile, sanitizeDigits, sanitizePrice, validateImageFile } from '../../utils'

import type { CheckedState } from '@/components'
import type { CreateProductSchemaInput } from '@/types'
import type { PendingFile } from '../../types'

/* ========================================================================
                             CreateProductForm
======================================================================== */

// # Do some general cleanup and review before jumping back into tutorial.

// # Change password on default user unless you want to get hacked.

// # Do a fresh review of this file and UpdateProductForm with Claude.

// # Test this file in the production build. Make sure there's no need for revalidatePath and or router.refresh()

// # We may want to change the validateImageFile logic.

// # Additionally, we'll need some kind of CRON job that checks DB against UploadThing
// # images periodically and prunes out orphaned images.

export const CreateProductForm = () => {
  const router = useRouter()

  /* ======================
        state & refs
  ====================== */

  const [isPending, startTransition] = React.useTransition()
  const [name, setName] = React.useState('')
  const [slug, setSlug] = React.useState('')
  const [category, setCategory] = React.useState('')
  const [brand, setBrand] = React.useState('')
  const [price, setPrice] = React.useState('')
  const [stock, setStock] = React.useState('')
  const [description, setDescription] = React.useState('')
  const [pendingImages, setPendingImages] = React.useState<PendingFile[]>([])

  const [isFeatured, setIsFeatured] = React.useState<CheckedState>(false)
  const [pendingBanner, setPendingBanner] = React.useState<PendingFile | null>(null)

  const imageInputRef = React.useRef<HTMLInputElement>(null)
  const bannerInputRef = React.useRef<HTMLInputElement>(null)

  // Registry of every blob URL we've created that hasn't been revoked yet.
  // It's the single source of truth for "which blob URLs are still alive."
  const livePreviewUrlsRef = React.useRef<Set<string>>(new Set())

  /* ======================
      useUploadThing()
  ====================== */
  // useUploadThing() gives us programmatic uploads (no UI component).
  // Errors thrown by the server middleware (Unauthorized, Forbidden...) surface in onUploadError.

  const productImageUploader = useUploadThing('productImage', {
    onUploadError: (err) => {
      toast.error(err.message)
    }
  })

  const bannerImageUploader = useUploadThing('bannerImage', {
    onUploadError: (err) => {
      toast.error(err.message)
    }
  })

  const isBusy = isPending || productImageUploader.isUploading || bannerImageUploader.isUploading

  /* ======================
      Preview Lifecycle
  ====================== */
  // Every blob URL is created through addPreview() and destroyed through
  // releasePreview() / releaseAllPreviews(). Because creation and revocation
  // are paired here, the registry can't drift out of sync with what's alive.
  // Revoking is idempotent, so calling these more than once is always safe.

  const addPreview = React.useCallback((file: File): PendingFile => {
    const pending = createPendingFile(file)
    livePreviewUrlsRef.current.add(pending.previewUrl)
    return pending
  }, [])

  const releasePreview = React.useCallback((previewUrl: string) => {
    URL.revokeObjectURL(previewUrl)
    livePreviewUrlsRef.current.delete(previewUrl)
  }, [])

  const releaseAllPreviews = React.useCallback(() => {
    livePreviewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))
    livePreviewUrlsRef.current.clear()
  }, [])

  // Unmount safety net. Revokes whatever is still registered.
  // After a successful submit the registry is already empty (see handleSubmit),
  // so this is a no-op there. It matters for every other exit: navigating away
  // mid-edit, a failed submit followed by leaving, etc.
  React.useEffect(() => {
    return () => releaseAllPreviews()
  }, [releaseAllPreviews])

  /* ======================
        handleSubmit()
  ====================== */

  const handleSubmit = (e: React.MouseEvent<HTMLButtonElement, MouseEvent>) => {
    e.preventDefault()
    if (isBusy) return

    /* ======================
            Validation
    ====================== */
    // Validate everything BEFORE uploading anything
    // We don't have real URLs yet, so we validate with the local preview URLs
    // as stand-ins. If your schema does strict checks on image URLs (e.g. an
    // allowed hostname), consider a variant of the schema for this step.

    const preValidation = CreateProductFormSchema.safeParse({
      name: name,
      slug: slug,
      category: category,
      brand: brand,
      description: description,
      stock: stock,
      images: pendingImages.map((pendingImage) => pendingImage.previewUrl),
      isFeatured: isFeatured,
      banner: pendingBanner?.previewUrl ?? null,
      price: price
    })

    const { data: zodData, error: zodError, success: zodSuccess } = preValidation

    if (zodSuccess === false) {
      const _formattedZodErrors = formatZodErrors(zodError)
      // ! console.log(formattedZodErrors)
      // ! This is temporary. Ultimately, we want errors to be
      // ! distributed to the individual fields.
      toast.error('All fields are required.')
      return
    }

    if (isFeatured && !pendingBanner) {
      toast.error('Featured products need a banner image.')
      return
    }

    // This is an artificial constraint. The alternative would be to remove the isFeatured
    // condition from if statment below: if (isFeatured && pendingBanner) { ... }
    if (!isFeatured && pendingBanner) {
      toast.error(
        "You've added a banner, but the product's not featured. Banners should only be added to featured products. Remove the banner or make the product featured."
      )
      return
    }

    ///////////////////////////////////////////////////////////////////////////
    //
    // This is done BEFORE calling productImageUploader.startUpload()
    // It preempts the error that would generate a toast from
    // productImageUploader.startUpload()'s onUploadError callback:
    //
    //   "Invalid config: FileCountMismatch"
    //
    ///////////////////////////////////////////////////////////////////////////

    if (pendingImages.length > 3) {
      toast.error('A maximum of three product images is allowed.')
      return
    }

    startTransition(async () => {
      try {
        // startUpload() resolves to undefined if the upload fails
        // productImageUploader's onUploadError will expose the error.
        const imageResults = await productImageUploader.startUpload(pendingImages.map((p) => p.file))

        if (!imageResults || imageResults.length !== pendingImages.length) {
          return
        }

        // Todo: Test this...
        let bannerUrl: string | null = null
        if (isFeatured && pendingBanner) {
          const bannerResults = await bannerImageUploader.startUpload([pendingBanner.file])
          if (!bannerResults || !bannerResults[0]) {
            // Optional: delete the product images we just uploaded (see notes).
            toast.error('Banner image upload failed.')
            return
          }
          bannerUrl = bannerResults[0].ufsUrl
        }

        const createProductInput: CreateProductSchemaInput = {
          name: zodData.name,
          // Make sure it's slugified. Note: Slugifying twice gives the same result as slugifying once.
          slug: slugify(zodData.slug, { lower: true, strict: true }),
          category: zodData.category,
          brand: zodData.brand,
          description: zodData.description,
          stock: Number(zodData.stock),
          images: imageResults.map((r) => r.ufsUrl),
          isFeatured: zodData.isFeatured,
          banner: bannerUrl,
          price: zodData.price
        }

        const {
          // code,
          // data,
          // # Eventually use errors to programmatically update form.
          errors,
          message,
          success
        } = await createProduct(createProductInput)

        if (success !== true) {
          // # Optional: delete the files we uploaded, otherwise they're orphaned.

          if (Array.isArray(errors)) {
            console.log(errors)
          }
          toast.error(message)
          return
        }

        toast.success(message)

        /* ======================
            Post-success cleanup
        ====================== */
        // Revoke the blob URLs explicitly, BEFORE clearing state.

        releaseAllPreviews()

        // Unlike UpdateProductForm, resetting the fields is correct here: a
        // create form should come back empty if it's ever shown again.
        setName('')
        setSlug('')
        setCategory('')
        setBrand('')
        setPrice('')
        setStock('')
        setDescription('')
        setPendingImages([])
        setIsFeatured(false)
        setPendingBanner(null)

        router.push('/admin/products')
      } catch (err) {
        toast.error(err && typeof err === 'object' && 'message' in err ? err.message : 'An error occurred.')
      } finally {
        // ...
      }
    })
  }

  /* ======================
          return
  ====================== */

  return (
    <form
      onSubmit={(e) => e.preventDefault()}
      className='bg-card mx-auto max-w-200 space-y-4 rounded-lg border p-4 shadow'
      noValidate
    >
      {/* Name */}

      <Input
        labelProps={{
          children: 'Name',
          labelRequired: true
        }}

        inputProps={{
          className: 'bg-card-accented',
          autoComplete: 'off',
          name: 'name',
          onChange: (e) => setName(e.target.value),
          placeholder: 'Product name...',
          spellCheck: false,
          type: 'text',
          value: name
        }}
      />

      {/* Slug */}

      <Input
        labelProps={{
          children: 'Slug',
          labelRequired: true
        }}

        inputProps={{
          className: 'bg-card-accented',
          autoComplete: 'off',
          name: 'slug',
          onChange: (e) => setSlug(e.target.value),
          placeholder: 'Product slug...',
          spellCheck: false,
          type: 'text',
          value: slug
        }}

        renderInputBase={(inputBase) => {
          return (
            <div className='flex gap-2'>
              {inputBase}
              <Button
                className='shadow-none'
                onClick={() => {
                  const newSlug = slugify(slug, { lower: true, strict: true })
                  setSlug(newSlug)
                }}
                type='button'
              >
                Slugify
              </Button>
            </div>
          )
        }}
      />

      {/* Category */}

      <Input
        labelProps={{
          children: 'Category',
          labelRequired: true
        }}

        inputProps={{
          className: 'bg-card-accented',
          autoComplete: 'off',
          name: 'category',
          onChange: (e) => setCategory(e.target.value),
          placeholder: 'Product category...',
          spellCheck: false,
          type: 'text',
          value: category
        }}
      />

      {/* Brand */}

      <Input
        labelProps={{
          children: 'Brand',
          labelRequired: true
        }}

        inputProps={{
          className: 'bg-card-accented',
          autoComplete: 'off',
          name: 'brand',
          onChange: (e) => setBrand(e.target.value),
          placeholder: 'Product brand...',
          spellCheck: false,
          type: 'text',
          value: brand
        }}
      />

      {/* Price */}

      <Input
        labelProps={{
          children: 'Price',
          labelRequired: true
        }}

        inputProps={{
          className: 'bg-card-accented',
          autoComplete: 'off',
          name: 'price',
          onChange: (e) => {
            setPrice(sanitizePrice(e.target.value))
          },
          // ❌ inputMode: 'decimal',
          placeholder: 'Product price...',
          spellCheck: false,
          // Don't use type number. Instead rely on the regex in onChange.
          type: 'text',
          value: price
        }}
      />

      {/* Stock */}

      <Input
        labelProps={{
          children: 'Stock',
          labelRequired: true
        }}

        inputProps={{
          className: 'bg-card-accented',
          autoComplete: 'off',
          name: 'stock',
          onChange: (e) => {
            setStock(sanitizeDigits(e.target.value))
          },
          inputMode: 'numeric',
          placeholder: 'Product stock...',
          spellCheck: false,
          // Don't use type number. Instead rely on the regex in onChange.
          type: 'text',
          value: stock
        }}
      />

      {/* Description */}

      <Textarea
        labelProps={{
          children: 'Description',
          labelRequired: true
        }}

        textareaProps={{
          className: 'bg-card-accented',
          autoComplete: 'off',
          name: 'description',
          onChange: (e) => setDescription(e.target.value),
          placeholder: 'Product description...',
          spellCheck: false,
          value: description
        }}
      />

      {/* Images */}

      <section>
        {pendingImages.length > 0 && (
          <div className='mb-2 flex flex-wrap justify-center gap-2'>
            {pendingImages.map((pendingImage) => (
              <div key={pendingImage.id} className='relative size-28 overflow-hidden rounded border shadow'>
                {/* Use the unoptimized prop. Why? next/image can't optimize blob: URLs 

                  <Image
                    src={pending.previewUrl}
                    alt='product image preview'
                    className='size-full object-cover object-center'
                    width={100}
                    height={100}
                    unoptimized
                  />
                
                Or just switch to <img />
            
                */}
                <img
                  alt='Product Image Preview'
                  className='size-full object-cover object-center'
                  src={pendingImage.previewUrl}
                />

                <button
                  aria-label='Delete Product Image'
                  className={cn(
                    'text-muted-foreground hover:text-destructive absolute top-1 right-0 m-0 p-0',
                    isBusy && 'pointer-events-none'
                  )}
                  disabled={isBusy}

                  onClick={() => {
                    if (isBusy) return
                    releasePreview(pendingImage.previewUrl)
                    setPendingImages((prev) => prev.filter((p) => p.id !== pendingImage.id))
                  }}
                  title='Delete Product Image'
                  type='button'
                >
                  <Trash />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Hidden native input, triggered by a normal Button */}
        <input
          accept='image/jpeg,image/png,.jpg,.jpeg,.png'
          className='hidden'
          multiple
          onChange={(e) => {
            const files = Array.from(e.target.files ?? [])
            // Reset so selecting the same file again still fires onChange.
            e.target.value = ''
            const accepted: PendingFile[] = []

            for (const file of files) {
              const error = validateImageFile(file)
              if (error) toast.error(error)
              else accepted.push(addPreview(file))
            }

            if (accepted.length > 0) setPendingImages((prev) => [...prev, ...accepted])
          }}
          ref={imageInputRef}
          type='file'
        />

        <Button
          className='mx-auto flex min-w-55'
          disabled={isBusy}
          // onClick trigger the <input> above.
          onClick={() => imageInputRef.current?.click()}
          type='button'
        >
          Choose Product Images
        </Button>
      </section>

      {/* isFeatured */}

      <div>
        <div className='mb-1 flex items-center text-sm leading-none font-medium select-none'>
          Is This A Featured Product?
        </div>

        <Checkbox
          // # error={singleCheckError}
          // # touched={singleCheckTouched}
          labelProps={{
            children: isFeatured ? 'Featured' : 'Not Featured'
          }}

          checkProps={{
            checked: isFeatured,

            name: 'isFeatured',
            // # onBlur: (checkedState) => {
            // #   if (!singleCheckTouched) {
            // #     setSingleCheckTouched(true)
            // #   }
            // #   validateSingleCheck(checkedState)
            // # },
            onChange: (checkedState) => {
              setIsFeatured(checkedState)
              // # if (singleCheckTouched) {
              // #   validateSingleCheck(checkedState)
              // # }
            },

            value: 'Single Checkbox checked!'
          }}
        />
      </div>

      {/* Banner  */}

      {pendingBanner && (
        <div className='relative w-full overflow-hidden rounded border shadow'>
          <img
            alt='Banner Image Preview'
            className='w-full object-cover object-center'
            src={pendingBanner.previewUrl}
          />

          <button
            aria-label='Delete Banner Image'
            className={cn(
              'text-muted-foreground hover:text-destructive absolute top-1 right-0 m-0 p-0',
              isBusy && 'pointer-events-none'
            )}
            disabled={isBusy}

            onClick={() => {
              if (isBusy || !pendingBanner) return
              releasePreview(pendingBanner.previewUrl)
              setPendingBanner(null)
            }}
            title='Delete Banner Image'
            type='button'
          >
            <Trash />
          </button>
        </div>
      )}

      {isFeatured && !pendingBanner && (
        <>
          <input
            accept='image/jpeg,image/png,.jpg,.jpeg,.png'
            className='hidden'

            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (!file) return

              const error = validateImageFile(file)
              if (error) {
                toast.error(error)
                return
              }
              // This input only renders when there's no pendingBanner, so there's
              // never a previous preview to revoke here. Just register the new one.
              setPendingBanner(addPreview(file))
            }}
            ref={bannerInputRef}
            type='file'
          />
          <Button
            className='mx-auto flex min-w-55'
            disabled={isBusy}
            onClick={() => bannerInputRef.current?.click()}
            type='button'
          >
            Choose Banner Image
          </Button>
        </>
      )}

      <Button className='flex w-full' disabled={isBusy} loading={isPending} onClick={handleSubmit} type='button'>
        {isPending ? 'Submitting' : 'Submit'}
      </Button>
    </form>
  )
}
