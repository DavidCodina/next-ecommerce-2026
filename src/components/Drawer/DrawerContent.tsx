'use client'

import * as React from 'react'
import { cn } from 'cn'
import { Drawer as DrawerPrimitive } from 'vaul'

import { DrawerPortal } from './DrawerPortal'
import { DrawerOverlay } from './DrawerOverlay'

import type { DrawerPortalProps } from './DrawerPortal'
import type { DrawerOverlayProps } from './DrawerOverlay'

// ❌ Removed: data-[vaul-drawer-direction=bottom]:mt-24
// ❌ Removed: data-[vaul-drawer-direction=bottom]:max-h-[80vh]
const BOTTOM_MIXIN = `
data-[vaul-drawer-direction=bottom]:inset-x-0
data-[vaul-drawer-direction=bottom]:bottom-0
data-[vaul-drawer-direction=bottom]:rounded-t-xl
data-[vaul-drawer-direction=bottom]:border-t
`

// ❌ Removed: data-[vaul-drawer-direction=left]:sm:max-w-sm
// ❌ Removed: data-[vaul-drawer-direction=left]:w-3/4
const LEFT_MIXIN = `
data-[vaul-drawer-direction=left]:inset-y-0
data-[vaul-drawer-direction=left]:left-0
data-[vaul-drawer-direction=left]:rounded-r-xl
data-[vaul-drawer-direction=left]:border-r
`

// ❌ Removed: data-[vaul-drawer-direction=right]:sm:max-w-sm
// ❌ Removed: data-[vaul-drawer-direction=right]:w-3/4
const RIGHT_MIXIN = `
data-[vaul-drawer-direction=right]:inset-y-0
data-[vaul-drawer-direction=right]:right-0
data-[vaul-drawer-direction=right]:rounded-l-xl
data-[vaul-drawer-direction=right]:border-l
`

// ❌ Removed: data-[vaul-drawer-direction=top]:mb-24
// ❌ Removed: data-[vaul-drawer-direction=top]:max-h-[80vh]
const TOP_MIXIN = `
data-[vaul-drawer-direction=top]:inset-x-0
data-[vaul-drawer-direction=top]:top-0
data-[vaul-drawer-direction=top]:rounded-b-xl
data-[vaul-drawer-direction=top]:border-b
`

const baseClasses = `
group/drawer-content
bg-card fixed z-50 flex h-auto flex-col overflow-y-auto overflow-x-hidden
${BOTTOM_MIXIN}
${LEFT_MIXIN}
${RIGHT_MIXIN}
${TOP_MIXIN}
`

type DrawerContentProps = React.ComponentProps<typeof DrawerPrimitive.Content> & {
  overlayProps?: DrawerOverlayProps
  portalProps?: DrawerPortalProps
}

/* ========================================================================

======================================================================== */

export function DrawerContent({
  className,
  children,
  overlayProps = {},
  portalProps = {},
  ...otherProps
}: DrawerContentProps) {
  return (
    <DrawerPortal {...portalProps} data-slot='drawer-portal'>
      <DrawerOverlay {...overlayProps} />
      <DrawerPrimitive.Content {...otherProps} data-slot='drawer-content' className={cn(baseClasses, className)}>
        {children}
      </DrawerPrimitive.Content>
    </DrawerPortal>
  )
}
