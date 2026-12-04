'use client'

import * as React from 'react'
import { cn } from 'cn'

const baseClasses = `
flex flex-col gap-0.5 p-4
md:gap-1.5 md:text-left
group-data-[vaul-drawer-direction=bottom]/drawer-content:text-center
group-data-[vaul-drawer-direction=top]/drawer-content:text-center 
`

/* ========================================================================

======================================================================== */

export function DrawerHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot='drawer-header' className={cn(baseClasses, className)} {...props} />
}
