'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Button } from '@/components'

type PaginationProps = {
  page: number
  pages: number
}

const toPositiveInt = (value: unknown, fallback = 1) => {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 ? value : fallback
}

/* ========================================================================

======================================================================== */
///////////////////////////////////////////////////////////////////////////
//
// This is a very simple Pagination component. It increments or decrements
// the ?page search parameter, then pushes to the previous or next page.
// It works in conjunction with the getMyOrders() action, which reads from
// the page.tsx props.searchParams and only gets a subset of orders:
//
//   const { data, success } = await getMyOrders({ page: pageAsNumber, limit: 10 })
//
// This version is useful for demonstration, but it's kind of impractical. In practice,
// we should just get ALL of the user's orders, then use client-side pagination to only
// show a subset of them at any given time. In other words, it's unlikely that the user
// has so many orders that it justifies server-side pagination.
//
///////////////////////////////////////////////////////////////////////////

export const ServerPagination = ({ page: pageProp = 1, pages: pagesProp = Infinity }: PaginationProps) => {
  const router = useRouter()
  const searchParams = useSearchParams()

  // In the rare case where the pages props is not an actual number,
  // it's better to leave it open rather than preventing users from
  // navigating to valid results at all.
  const pages = toPositiveInt(pagesProp, Infinity)
  // Math.min() keeps page <= pages
  const page = Math.min(toPositiveInt(pageProp), pages)

  const disablePrevious = page <= 1
  const disableNext = page >= pages

  /* ======================
        clampPage()
  ====================== */

  const clampPage = (newPage: number) => Math.min(Math.max(newPage, 1), Math.max(pages, 1))

  /* ======================
         goToPage()
  ====================== */

  const goToPage = (newPage: number) => {
    // Clamp so we can never navigate out of bounds
    const safePage = clampPage(newPage)

    // Copy ALL existing params (filters, sort, search, etc.)
    const params = new URLSearchParams(searchParams.toString())
    params.set('page', String(safePage))

    // Note: Even though the server page.tsx is changing, this
    // Pagination component won't remount on every push.
    router.push(`?${params.toString()}`, { scroll: false })
  }

  /* ======================

  ====================== */

  const handlePrev = () => {
    if (disablePrevious) return
    goToPage(page - 1)
  }

  const handleNext = () => {
    if (disableNext) return
    goToPage(page + 1)
  }

  /* ======================
          return
  ====================== */

  return (
    <nav aria-label='Pagination' className='mt-4 flex items-center justify-center gap-2'>
      <Button
        aria-label='Previous page'
        title='Previous page'
        isIcon
        disabled={disablePrevious}
        onClick={handlePrev}
        size='sm'
      >
        <ArrowLeft aria-hidden='true' />
      </Button>

      {/* aria-live='polite': A live region tells screen readers: “watch this element, and when its content changes, 
      announce it without the user having to move focus there. Why it’s needed here: When a sighted 
      user clicks Next, they see the number change from 2 to 3. A screen reader user’s focus stays 
      on the Next button, so they get no feedback that anything happened. A live region fixes that 
      by announcing the new page automatically.
      

      aria-atomic='true': This controls how much gets announced when something inside the region changes:
        - false (default): only the part that changed is announced.
        - true: the entire region is read again, even if only a small part changed.
      
      Going from page 2 to 3 changes only the {page} text node. Without aria-atomic, the user would hear just “3”. 
      With it, they hear the whole region: “Page 3 of 5”. That’s why the sr-only spans sit inside the same live 
      region as the number. */}

      <span aria-live='polite' aria-atomic='true' className='text-primary text-xl font-bold'>
        <span className='sr-only'>Page </span>
        {page}
        {Number.isFinite(pages) && <span className='sr-only'> of {pages}</span>}
      </span>

      <Button aria-label='Next page' title='Next page' isIcon disabled={disableNext} onClick={handleNext} size='sm'>
        <ArrowRight aria-hidden='true' />
      </Button>
    </nav>
  )
}
