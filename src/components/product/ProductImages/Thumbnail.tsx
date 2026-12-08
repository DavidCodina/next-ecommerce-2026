'use client'

import * as React from 'react'
// ❌ import Image from 'next/image'
import { ImageWithFallback } from '@/components'

/* ========================================================================

======================================================================== */

export const Thumbnail = ({ src }: { src: string }) => {
  /* ======================
          return
  ====================== */

  return <ImageWithFallback src={src} alt='image' width={100} height={100} />
}
