'use client'

import * as React from 'react'
// ❌ import Image from 'next/image'
import { cn } from '@/utils'
import { ImageWithFallback } from '@/components'
import { Thumbnail } from './Thumbnail'

/* ========================================================================

======================================================================== */

export const ProductImages = ({ images }: { images: string[] }) => {
  const [current, setCurrent] = React.useState(0)
  const currentImage = images[current]

  /* ======================
          return
  ====================== */

  return (
    <div className='space-y-4'>
      <ImageWithFallback
        alt='product image'
        className='border-primary min-h-75 rounded-xl border object-cover object-center shadow-sm'
        height={1000}
        src={currentImage}
        width={1000}
      />

      <div className='flex gap-2'>
        {images.map((image, index) => (
          <div
            key={`${image}-${index}`}
            className={cn('cursor-pointer overflow-hidden rounded-lg border', current === index && 'border-primary')}
            onClick={() => setCurrent(index)}
          >
            <Thumbnail src={image} />
          </div>
        ))}
      </div>
    </div>
  )
}
