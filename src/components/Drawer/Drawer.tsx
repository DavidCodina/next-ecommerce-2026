'use client'

import * as React from 'react'
import { Drawer as DrawerPrimitive } from 'vaul'

/* ========================================================================

======================================================================== */
// Root: https://vaul.emilkowal.ski/api#root
// Contains all the parts of a drawer.

export function Drawer({
  defaultOpen,
  open,
  onOpenChange,
  modal,
  container,
  direction,
  onAnimationEnd,
  dismissible,
  handleOnly,
  repositionInputs,

  ...otherProps
}: React.ComponentProps<typeof DrawerPrimitive.Root>) {
  return (
    <DrawerPrimitive.Root
      data-slot='drawer'
      {...otherProps} // snapPoints, activeSnapPoint, setActiveSnapPoint, fadeFromIndex, snapToSequentialPoint

      defaultOpen={defaultOpen}
      open={open}
      onOpenChange={onOpenChange}
      modal={modal}
      container={container}
      direction={direction}
      onAnimationEnd={onAnimationEnd}
      dismissible={dismissible}
      handleOnly={handleOnly}
      repositionInputs={repositionInputs}
    />
  )
}
