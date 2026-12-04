'use client'

import * as React from 'react'
import { Drawer as DrawerPrimitive } from 'vaul'

export type DrawerPortalProps = React.ComponentProps<typeof DrawerPrimitive.Portal>

/* ========================================================================

======================================================================== */

export function DrawerPortal({ ...props }: DrawerPortalProps) {
  return <DrawerPrimitive.Portal data-slot='drawer-portal' {...props} />
}
