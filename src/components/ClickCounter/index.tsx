'use client'

import * as React from 'react'
import { Button } from '@/components'

type ClickCounterProps = Omit<React.ComponentProps<typeof Button>, 'children'>

/* ========================================================================

======================================================================== */
// This is useful during development for testing the persistence of local state.

export const ClickCounter = ({ onClick, ...otherProps }: ClickCounterProps) => {
  const [count, setCount] = React.useState(0)

  /* ======================
          return 
  ====================== */

  return (
    <Button
      {...otherProps}

      onClick={(e) => {
        onClick?.(e)
        setCount((v) => v + 1)
      }}
    >
      Count: {count}
    </Button>
  )
}
