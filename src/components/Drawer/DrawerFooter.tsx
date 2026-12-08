'use client'

import * as React from 'react'
import { cn } from 'cn'

const baseClasses = `
flex flex-col gap-2
mt-auto p-4
`

/* ========================================================================

======================================================================== */

export function DrawerFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot='drawer-footer' className={cn(baseClasses, className)} {...props} />
}
