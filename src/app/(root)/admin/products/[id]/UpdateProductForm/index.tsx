'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
// ❌ import Image from 'next/image'
import slugify from 'slugify'
import { toast } from 'sonner'
import { Trash } from 'lucide-react'

import { useUploadThing } from '@/lib/uploadthing'
import { cn, formatZodErrors, stripObjectOf } from '@/utils'

import { adminUpdateProduct } from '@/actions'
import { UpdateProductFormSchema } from '@/lib/validators'
import { Button, Checkbox, ImageWithFallback, Input, Textarea } from '@/components'
import { createPendingFile, sanitizeDigits, sanitizePrice, validateImageFile } from '../../utils'
import { DeleteProductImageButton } from './DeleteProductImageButton'
import { DeleteBannerImageButton } from './DeleteBannerImageButton'

import type { ClientUploadedFileData } from 'uploadthing/types'
import type { CheckedState } from '@/components'
import type { Product, UpdateProductSchemaInput } from '@/types'
import type { PendingFile } from '../../types'

type UpdateProductFormProps = {
  product: Product
}

/* ========================================================================
      
======================================================================== */
// # We might want to have some kind of CRON job that checks for orphaned images between DB
// # and UploadThing. Of course, we'd also need a way to differentiate product images from banners

// # Test this file in the production build. Make sure there's no need for revalidatePath and or router.refresh()

export const UpdateProductForm = ({ product }: UpdateProductFormProps) => {
  const router = useRouter()

  /* ======================
        state & refs
  ====================== */

  const [isPending, startTransition] = React.useTransition()

  const [name, setName] = React.useState(() => {
    if (product && typeof product === 'object' && typeof product.name === 'string') {
      return product.name
    }
    return ''
  })

  const [slug, setSlug] = React.useState(() => {
    if (product && typeof product === 'object' && typeof product.slug === 'string') {
      return product.slug
    }
    return ''
  })

  const [category, setCategory] = React.useState(() => {
    if (product && typeof product === 'object' && typeof product.category === 'string') {
      return product.category
    }
    return ''
  })
  const [brand, setBrand] = React.useState(() => {
    if (product && typeof product === 'object' && typeof product.brand === 'string') {
      return product.brand
    }
    return ''
  })

  const [price, setPrice] = React.useState(() => {
    if (product && typeof product === 'object' && typeof product.price === 'string') {
      return product.price
    }
    return ''
  })

  const [stock, setStock] = React.useState(() => {
    if (product && typeof product === 'object' && typeof product.stock === 'number') {
      return String(product.stock)
    }
    return ''
  })

  const [description, setDescription] = React.useState(() => {
    if (product && typeof product === 'object' && typeof product.description === 'string') {
      return product.description
    }
    return ''
  })

  const [images, setImages] = React.useState<string[]>(() => {
    if (product && typeof product === 'object' && Array.isArray(product.images)) {
      return product.images
    }
    return []
  })

  const [pendingImages, setPendingImages] = React.useState<PendingFile[]>([])

  const [isFeatured, setIsFeatured] = React.useState<CheckedState>(() => {
    if (product && typeof product === 'object' && typeof product.isFeatured === 'boolean') {
      return product.isFeatured
    }
    return false
  })

  const [banner, setBanner] = React.useState<string | null>(() => {
    if (product && typeof product === 'object' && typeof product.banner === 'string') {
      return product.banner
    }
    return null
  })

  const [pendingBanner, setPendingBanner] = React.useState<PendingFile | null>(null)

  const [deletingProductImage, setDeletingProductImage] = React.useState(false)
  const [deletingBannerImage, setDeletingBannerImage] = React.useState(false)

  const imageInputRef = React.useRef<HTMLInputElement>(null)
  const bannerInputRef = React.useRef<HTMLInputElement>(null)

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

  const isBusy =
    isPending ||
    productImageUploader.isUploading ||
    bannerImageUploader.isUploading ||
    deletingProductImage ||
    deletingBannerImage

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

  // Unmount safety net: revokes whatever is still registered.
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

    //  This needs to be images + pendingImages. It's used as part of preValidation
    const allImages = [...images, ...pendingImages.map((pendingImage) => pendingImage.previewUrl)]
    const maybeBanner = banner ? banner : pendingBanner?.previewUrl ? pendingBanner?.previewUrl : null

    const preValidation = UpdateProductFormSchema.safeParse({
      name: name,
      slug: slug,
      category: category,
      brand: brand,
      description: description,
      stock: stock,
      images: allImages,
      isFeatured: isFeatured,
      banner: maybeBanner,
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

    if (isFeatured && !maybeBanner) {
      toast.error('Featured products need a banner image.')
      return
    }

    // This is an artificial constraint. The alternative would be to remove the isFeatured
    // condition from if statment below: if (isFeatured && pendingBanner && !banner) { ... }
    if (!isFeatured && pendingBanner) {
      toast.error(
        "You've added a new (pending) banner, but the product's not featured. Banners should only be added to featured products. Remove banner or make product featured."
      )
      return
    }

    if (banner && pendingBanner) {
      toast.error('Developer Error: There should not be a banner AND pendingBanner.')
      return
    }

    ///////////////////////////////////////////////////////////////////////////
    //
    // This is done BEFORE calling productImageUploader.startUpload()
    // It preempts the error that could generate a toast from
    // productImageUploader.startUpload()'s onUploadError callback:
    //
    //   "Invalid config: FileCountMismatch"
    //
    // However, in the case of updating a product, the `maxFileCount:3` in
    // app/api/uploadthing/core.ts is not much help because it only constrains
    // upload count, not the total number of images. Consequently, this is really
    // the only line of defense against too many images.
    //
    ///////////////////////////////////////////////////////////////////////////

    if (pendingImages.length + images.length > 3) {
      toast.error('A maximum of three product images is allowed.')
      return
    }

    startTransition(async () => {
      try {
        let imageResults: ClientUploadedFileData<{ uploadedBy: string }>[] | undefined = undefined

        // Only run this if there are pendingImages
        if (pendingImages.length > 0) {
          imageResults = await productImageUploader.startUpload(pendingImages.map((p) => p.file))

          if (!imageResults || imageResults.length !== pendingImages.length) {
            return
          }
        }

        // Todo: Test this...
        let bannerUrl: string | null = null
        if (isFeatured && pendingBanner && !banner) {
          const bannerResults = await bannerImageUploader.startUpload([pendingBanner.file])
          if (!bannerResults || !bannerResults[0]) {
            toast.error('Banner image upload failed.')
            return
          }
          bannerUrl = bannerResults[0].ufsUrl
        }

        // The form validation actually doesn't allow empty string values. However,
        // it's still not a bad idea to strip them out of updateProductInput.
        // The updateProduct endpoint works like a PATCH such that all properties are
        // optional. Thus undefined is okay, but '' will error out.

        const strippedZodData = stripObjectOf({
          object: zodData,
          filterFunc: (value, _key) => {
            if (typeof value === 'string' && value.trim().length === 0) {
              return false
            }
            return true
          }
        }) as Partial<typeof zodData>

        // The real (non-blob) image URLs that this submit will persist.
        // Computed once so the request and the post-success state can't disagree.

        const savedImages = [
          ...images,
          ...(imageResults && Array.isArray(imageResults) ? imageResults.map((r) => r.ufsUrl) : [])
        ]
        const savedBanner = bannerUrl ?? banner ?? null

        const updateProductInput: UpdateProductSchemaInput = {
          ...strippedZodData,
          ...(strippedZodData.slug ? { slug: slugify(strippedZodData.slug, { lower: true, strict: true }) } : {}),
          ...(typeof strippedZodData.stock === 'string'
            ? { stock: Number(strippedZodData.stock) }
            : { stock: undefined }),

          // ⚠️ strippedZodData still contains allImages where some of
          // those could be blob preview URLs. We must fix that here.
          images: savedImages,
          // ⚠️  Similarly, strippedZodData still has maybeBanner, which could be a pendingBanner?.previewUrl.
          banner: savedBanner
        }

        const {
          // code,
          // data,
          // # Eventually use errors to programmatically update form.
          // # errors,
          message,
          success
        } = await adminUpdateProduct(product.id, updateProductInput)

        if (success !== true) {
          // # Optional: delete the files we uploaded, otherwise they're orphaned.
          toast.error(message)
          return
        }

        toast.success(message)

        /* ======================
            Post-success cleanup
        ====================== */
        ///////////////////////////////////////////////////////////////////////////
        //
        // We deliberately do NOT clear all fields (i.e., don't clear the text fields or isFeatured).
        //
        //   setName('')
        //   setSlug('')
        //   setCategory('')
        //   setBrand('')
        //   setPrice('')
        //   setStock('')
        //   setDescription('')
        //   setImages([])
        //   setPendingImages([])
        //   setIsFeatured(false)
        //   setBanner(null)
        //   setPendingBanner(null)
        //
        // They already hold exactly what was just saved, so if this form is ever
        // shown again (e.g. a preserved route + Back button) it still looks correct.
        //
        // Only the blob-backed state needs handling:
        //
        //   1. Promote the uploaded URLs into the "saved" state, so the new images
        //      don't disappear when the pending items are dropped.
        //
        //   2. Drop the pending items.
        //
        //   3. Revoke their blob URLs now, so nothing is left pointing at a dead URL
        //      and we don't depend on the form unmounting.
        //
        // React batches these updates, so there's no render where a revoked URL is shown.
        //
        ///////////////////////////////////////////////////////////////////////////

        setImages(savedImages)
        setBanner(savedBanner)
        setPendingImages([])
        setPendingBanner(null)
        releaseAllPreviews()

        router.push('/admin/products')
      } catch (err) {
        toast.error(err && typeof err === 'object' && 'message' in err ? err.message : 'An error occurred.')
      } finally {
        // ...
      }
    })
  }

  /* ======================
    renderImagePreviews()
  ====================== */

  const renderImagePreviews = () => {
    const isImages = images.length > 0
    const isPendingImages = pendingImages.length > 0
    const shouldPreview = isImages || isPendingImages

    const imageContainerClasses = 'relative size-28 overflow-hidden rounded border shadow'
    const imageClasses = 'size-full object-cover object-center'

    if (!shouldPreview) return null

    return (
      <div className='mb-2 flex flex-wrap justify-center gap-2'>
        {isImages &&
          images.map((image: string) => {
            return (
              <div key={image} className={imageContainerClasses}>
                <ImageWithFallback src={image} alt='product image' className={imageClasses} width={100} height={100} />

                {/* Calls deleteProductImage() server action to delete from DB then from UploadThing. */}
                <DeleteProductImageButton
                  disabled={isBusy}
                  // onDeleteStart and onDeleteEnd work in conjunction with the disabled prop.
                  onDeleteStart={() => setDeletingProductImage(true)}
                  onDeleteEnd={() => setDeletingProductImage(false)}
                  onDeleted={() => {
                    setImages((prev) => {
                      return prev.filter((x) => x !== image)
                    })
                  }}
                  productId={product.id}
                  url={image}
                />
              </div>
            )
          })}

        {isPendingImages &&
          pendingImages.map((pendingImage) => {
            return (
              <div key={pendingImage.id} className={imageContainerClasses}>
                <img alt='Product Image Preview' className={imageClasses} src={pendingImage.previewUrl} />

                {/* Deletes locally from pendingImages state */}
                <button
                  aria-label='Remove Image'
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
                  type='button'
                >
                  <Trash />
                </button>
              </div>
            )
          })}
      </div>
    )
  }

  /* ======================
    renderBannerPreview()
  ====================== */

  const renderBannerPreview = () => {
    const imageContainerClasses = 'relative w-full overflow-hidden rounded border shadow'
    const imageClasses = 'w-full object-cover object-center'

    if (banner) {
      return (
        <div className={imageContainerClasses}>
          <ImageWithFallback
            src={banner}
            alt='Banner Image Preview'
            className={imageClasses}
            width={1920}
            height={680}
          />

          {/* Calls deleteBannerImage() server action to delete from DB then from UploadThing. */}
          <DeleteBannerImageButton
            disabled={isBusy}
            productId={product.id}
            // onDeleteStart and onDeleteEnd work in conjunction with the disabled prop.
            onDeleteStart={() => setDeletingBannerImage(true)}
            onDeleteEnd={() => setDeletingBannerImage(false)}
            onDeleted={() => {
              setBanner(null)
              // This should never happen because DeleteBannerImageButton opts out whe
              // isFeatured is true. However, it's still a good failsafe to have.
              if (isFeatured === true) {
                setIsFeatured(false)
              }
            }}
            isFeatured={isFeatured as boolean}
          />
        </div>
      )
    }

    if (pendingBanner) {
      return (
        <div className={imageContainerClasses}>
          <img alt='Banner Image Preview' className={imageClasses} src={pendingBanner.previewUrl} />

          {/* Deletes locally from pendingBanner state */}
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
      )
    }

    return null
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
        {renderImagePreviews()}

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

      {renderBannerPreview()}

      {isFeatured && !banner && !pendingBanner && (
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

      <Button className='flex w-full' disabled={isBusy} loading={isPending} type='button' onClick={handleSubmit}>
        {isPending ? 'Submitting' : 'Submit'}
      </Button>
    </form>
  )
}
