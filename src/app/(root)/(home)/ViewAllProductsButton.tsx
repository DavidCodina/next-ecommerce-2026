'use client'

import { useRouter } from 'next/navigation'
import { Package } from 'lucide-react'

import { Button } from '@/components'

import type { ButtonProps } from '@/components'

/* ========================================================================
                        
======================================================================== */

export const ViewAllProductsButton = ({ onClick, ...otherProps }: ButtonProps) => {
  const router = useRouter()

  /* ======================
          return
  ====================== */

  return (
    <Button
      children='View All Products'
      leftSection={<Package />}
      {...otherProps}

      onClick={(e) => {
        onClick?.(e)
        router.push('/search')
      }}
    />
  )
}
