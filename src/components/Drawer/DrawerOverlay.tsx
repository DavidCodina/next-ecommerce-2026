'use client'

import * as React from 'react'
import { cn } from 'cn'
import { Drawer as DrawerPrimitive } from 'vaul'

// Removed supports-backdrop-filter:backdrop-blur-xs
// Used backdrop-blur-xs instead for lower specificity.
const baseClasses = `
fixed inset-0 z-50 bg-black/10
backdrop-blur-xs
data-open:animate-in
data-open:fade-in-0
data-closed:animate-out
data-closed:fade-out-0
`

export type DrawerOverlayProps = React.ComponentProps<typeof DrawerPrimitive.Overlay>

/* ========================================================================

======================================================================== */

export function DrawerOverlay({ className, ...props }: DrawerOverlayProps) {
  return <DrawerPrimitive.Overlay data-slot='drawer-overlay' className={cn(baseClasses, className)} {...props} />
}
