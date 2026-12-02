'use client'

import * as React from 'react'
import Image from 'next/image'

import { IMAGE_NOT_AVAILABLE } from '@/lib/constants'

type ImageProps = React.ComponentProps<typeof Image>

type Source = ImageProps['src']

type ImageWithFallbackProps = ImageProps & {
  fallback?: Source
}

/* ========================================================================

======================================================================== */

export const ImageWithFallback = ({
  alt = '',
  fallback = IMAGE_NOT_AVAILABLE,
  src,
  onError,
  ...otherProps
}: ImageWithFallbackProps) => {
  const [failedSrc, setFailedSrc] = React.useState<Source | null>(null)

  // A new `src` is automatically "not failed"
  const failed = !src || failedSrc === src

  /* ======================
          return 
  ====================== */

  return (
    <Image
      {...otherProps}
      alt={alt}
      src={failed ? fallback : src}
      onError={(e) => {
        onError?.(e)
        if (!failed) {
          setFailedSrc(src)
        }
      }}
    />
  )
}
