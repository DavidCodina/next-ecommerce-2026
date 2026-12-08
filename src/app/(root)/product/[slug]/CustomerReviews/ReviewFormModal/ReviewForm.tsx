'use client'

import { useEffect, useState, useTransition } from 'react'
import { Loader, Star } from 'lucide-react'
import { toast } from 'sonner'

import { CreateReviewFormSchema } from '@/lib/validators'
import { getUserReviewByProductId, createUpdateReview } from '@/actions'

import { formatZodErrors } from '@/utils'
import { Button, Input, Select, SelectGroup, SelectLabel, SelectItem, SelectValueType, Textarea } from '@/components'
import { CreateReviewSchemaInput } from '@/types'
import type { Review } from '@/types'

type ReviewFormProps = {
  productId: string
  userId: string
  onSubmitted: () => void
}

/* ========================================================================

======================================================================== */

export const ReviewForm = ({ onSubmitted, productId, userId }: ReviewFormProps) => {
  /* ======================
        state & refs
  ====================== */

  const [isPending, startTransition] = useTransition()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [rating, setRating] = useState<SelectValueType>('')

  const [_review, setReview] = useState<Review | null>(null)
  const [reviewLoading, setReviewLoading] = useState(true)

  /* ======================
        handleSubmit
  ====================== */

  const handleSubmit = async (e: React.MouseEvent<HTMLButtonElement, MouseEvent>) => {
    e.preventDefault()
    if (isPending) return

    /* ======================
            Validation
    ====================== */

    const {
      data: zodData,
      error: zodError,
      success: zodSuccess
    } = CreateReviewFormSchema.safeParse({
      title,
      description,
      rating,
      productId,
      userId
    })

    if (zodSuccess === false) {
      const _formattedZodErrors = formatZodErrors(zodError)
      // ! console.log(formattedZodErrors)
      // ! This is temporary. Ultimately, we want errors to be
      // ! distributed to the individual fields.
      toast.error('All fields are required.')
      return
    }

    const createUpdateReviewInput: CreateReviewSchemaInput = {
      title: zodData.title,
      description: zodData.description,
      productId: zodData.productId,
      userId: zodData.userId,
      rating: Number(zodData.rating)
    }

    startTransition(async () => {
      try {
        const {
          // code,
          // data,
          // # Eventually use errors to programmatically update form.
          errors,
          message,
          success
        } = await createUpdateReview(createUpdateReviewInput)

        if (success !== true) {
          toast.error(message)

          // ! Temporary...
          if (Array.isArray(errors)) {
            console.log(errors)
          }
          return
        }

        toast.success(message)

        /* ======================
          Post-success cleanup
        ====================== */

        onSubmitted()

        setTitle('')
        setDescription('')
        setRating('')
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'An error occurred.')
      } finally {
        // ...
      }
    })
  }

  /* ======================
        useEffect()
  ====================== */

  useEffect(() => {
    const handleGetUserReviewByProductId = async () => {
      setReviewLoading(true)
      try {
        // Note: If there's no user review for the associated product, the server action
        // will send back success:false, code:"NOT_FOUND". However, that's entirely a
        // possible outcome. However, for the client UI, we should not treat it as an error.
        const res = await getUserReviewByProductId(productId)
        const { data, success } = res

        if (
          success === true &&
          data &&
          typeof data === 'object' &&
          'title' in data &&
          'description' in data &&
          'rating' in data
        ) {
          setReview(data)
          setTitle(data.title)
          setDescription(data.description)
          setRating(String(data.rating))
        }
      } catch {
        // ...
      } finally {
        setReviewLoading(false)
      }
    }

    handleGetUserReviewByProductId()
  }, [productId])

  /* ======================
        renderLoader()
  ====================== */

  const renderLoader = () => {
    if (!reviewLoading) return null

    return (
      <div
        aria-live='polite'
        className='absolute inset-0 z-10 flex items-center justify-center backdrop-blur-[1px]'
        role='status'
      >
        <div className='text-primary flex items-center justify-center gap-2 text-lg font-semibold'>
          <Loader aria-hidden='true' className='size-8 animate-spin' />
          <span className='sr-only'>Checking for previous review...</span>
        </div>
      </div>
    )
  }

  /* ======================
          return
  ====================== */

  return (
    <form aria-busy={reviewLoading} onSubmit={(e) => e.preventDefault()} className='space-y-4' noValidate>
      <Input
        disabled={reviewLoading}
        labelProps={{
          children: 'Title',
          className: 'text-primary',
          labelRequired: true
        }}

        inputProps={{
          className: 'bg-card-accented',
          autoComplete: 'off',
          name: 'title',
          onChange: (e) => setTitle(e.target.value),
          placeholder: 'Title...',
          spellCheck: false,
          type: 'text',
          value: title
        }}
      />

      <Textarea
        disabled={reviewLoading}
        labelProps={{
          children: 'Description',
          className: 'text-primary',
          labelRequired: true
        }}

        textareaProps={{
          className: 'bg-card-accented',
          autoComplete: 'off',
          name: 'description',
          onChange: (e) => setDescription(e.target.value),
          placeholder: 'Description...',
          spellCheck: false,
          value: description
        }}
      />

      <Select
        disabled={reviewLoading}
        id='role'

        labelProps={{
          children: 'Rating',
          className: 'text-primary',
          labelRequired: true
        }}

        selectProps={{
          value: rating,
          name: 'rating'
        }}

        selectTriggerProps={{
          className: 'bg-card-accented'
        }}

        onChange={(value) => {
          setRating(value)
        }}
        placeholder={<span className=''>Select Rating...</span>}
      >
        <SelectGroup>
          <SelectLabel>Rating</SelectLabel>

          {Array.from({ length: 5 }).map((_, index) => (
            <SelectItem key={index} value={(index + 1).toString()}>
              {index + 1}
              <Star className='-ml-1 inline h-4 w-4' />
            </SelectItem>
          ))}
        </SelectGroup>
      </Select>

      <Button disabled={reviewLoading} className='flex w-full' loading={isPending} type='button' onClick={handleSubmit}>
        {isPending ? 'Submitting' : 'Submit'}
      </Button>

      {renderLoader()}
    </form>
  )
}
