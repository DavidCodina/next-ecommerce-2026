'use client'

import * as React from 'react'
import { cn } from 'cn'
import { Drawer as DrawerPrimitive } from 'vaul'

const baseClasses = `font-medium`

/* ========================================================================

======================================================================== */

export function DrawerTitle({ className, ...props }: React.ComponentProps<typeof DrawerPrimitive.Title>) {
  return <DrawerPrimitive.Title data-slot='drawer-title' className={cn(baseClasses, className)} {...props} />
}
