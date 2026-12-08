'use client'

import * as React from 'react'
import { cn } from 'cn'
import { Drawer as DrawerPrimitive } from 'vaul'

const baseClasses = `
text-muted-foreground text-sm
`

/* ========================================================================

======================================================================== */

export function DrawerDescription({ className, ...props }: React.ComponentProps<typeof DrawerPrimitive.Description>) {
  return (
    <DrawerPrimitive.Description data-slot='drawer-description' className={cn(baseClasses, className)} {...props} />
  )
}
