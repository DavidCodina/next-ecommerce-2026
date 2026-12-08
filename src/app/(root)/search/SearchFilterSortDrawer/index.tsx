import { Filter } from 'lucide-react'

import {
  Button,
  Drawer,
  // DrawerClose,
  DrawerContent,
  // DrawerHeader,
  // DrawerTitle,
  DrawerTrigger
} from '@/components'
import { SearchFilterSort } from './SearchFilterSort'

import type { Category, ResolvedSearchParams } from '../types'

type SearchFilterSortDrawerDrawerProps = {
  categories: Category[] | null | undefined
  searchParams: ResolvedSearchParams
}

/* ========================================================================

======================================================================== */

export const SearchFilterSortDrawer = async ({ categories, searchParams }: SearchFilterSortDrawerDrawerProps) => {
  /* ======================
          return
  ====================== */

  return (
    <Drawer direction='right'>
      <DrawerTrigger asChild>
        <Button className='fixed top-2 right-2' isIcon size='xs'>
          <Filter />
        </Button>
      </DrawerTrigger>

      <DrawerContent
        className='border-primary max-w-sm'
        overlayProps={{
          className: 'backdrop-blur-none'
        }}
        portalProps={{}}
      >
        <SearchFilterSort categories={categories} searchParams={searchParams} />
      </DrawerContent>
    </Drawer>
  )
}
