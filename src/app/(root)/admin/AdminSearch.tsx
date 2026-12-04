'use client'

import { useState, useEffect, useRef } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Trash } from 'lucide-react'
import { Input } from '@/components'

type AdminSearchProps = {
  placeholder?: string
}

/* ========================================================================

======================================================================== */

export const AdminSearch = ({ placeholder = 'Search...' }: AdminSearchProps) => {
  const pathname = usePathname()
  // # https://nextjs.org/docs/app/api-reference/functions/use-search-params#behavior
  // # We recommend wrapping the Client Component that uses useSearchParams in a <Suspense/> boundary.
  // # This will allow any Client Components above it to be prerendered and sent as part of initial HTML.
  const searchParams = useSearchParams()
  const router = useRouter()

  /* ======================
        state & refs
  ====================== */

  const [query, setQuery] = useState(searchParams.get('query') || '')
  const inputRef = useRef<HTMLInputElement>(null)

  /* ======================
        pushQuery()
  ====================== */
  // Shared by search & clear. Preserves all other params (sort, filters, etc.)

  const pushQuery = (value: string) => {
    // searchParams is read-only, so copy it into a mutable URLSearchParams
    const params = new URLSearchParams(searchParams.toString())
    const trimmedValue = value.trim()

    if (trimmedValue) {
      params.set('query', trimmedValue)
    } else {
      params.delete('query')
    }

    // A new search (or clearing one) should start from the first page.
    params.delete('page')

    const queryString = params.toString()

    router.push(queryString ? `${pathname}?${queryString}` : pathname)
  }

  /* ======================
        handleClear()
  ====================== */

  const handleClear = () => {
    setQuery('')
    pushQuery('')
    // The clear button unmounts once query is empty, so move focus back
    // to the input instead of letting it fall to <body>.
    inputRef.current?.focus()
  }

  /* ======================
        useEffect()
  ====================== */

  useEffect(() => {
    setQuery(searchParams.get('query') || '')
  }, [searchParams])

  /* ======================
          return
  ====================== */

  return (
    <div className='relative flex-1' role='search'>
      <Input
        inputProps={{
          'aria-label': 'Search',
          // enterKeyHint='search'. Without a form, mobile keyboards won't
          // show a "Search" key on their own. This hint fixes that.
          enterKeyHint: 'search',
          fieldSize: 'sm',
          name: 'query',
          onChange: (e) => setQuery(e.target.value),

          onKeyDown: (e) => {
            // isComposing: don't search when Enter merely confirms an IME
            // composition (Japanese, Chinese, Korean, etc.)
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              pushQuery(query)
            }
          },
          placeholder: placeholder,

          ref: inputRef,
          value: query
        }}
        renderInputBaseOnly
      />

      {/* {query.trim() && (
        <Link
          aria-label='Clear Search'
          className='text-muted-foreground hover:text-destructive focus-within:text-destructive focus-visible:ring-destructive/50 absolute top-1/2 right-1 -translate-y-1/2 rounded outline-none focus-visible:ring-[3px]'
          href={pathname}
          title='Clear Search'
        >
          <Trash aria-hidden='true' className='size-[1.25em]' />
        </Link>
      )} */}

      {query.trim() && (
        <button
          aria-label='Clear search'
          className='text-muted-foreground hover:text-destructive focus-visible:text-destructive focus-visible:ring-destructive/50 absolute top-1/2 right-1 -translate-y-1/2 cursor-pointer rounded outline-none focus-visible:ring-[3px]'
          onClick={handleClear}
          title='Clear search'
          type='button'
        >
          {/* aria-hidden so the icon isn't announced on top of the label */}
          <Trash aria-hidden='true' className='size-[1.25em]' />
        </button>
      )}
    </div>
  )
}

/* ========================================================================
                              DEPRECATED_AdminSearch
======================================================================== */
///////////////////////////////////////////////////////////////////////////
//
// This was the original version. It's an interesting take on a query search implementation.
// However, one should be warned that it will cause a full page load, and wipe all local state.
//
// A plain <form action="/admin/orders" method="GET"> is handled by the browser's native form submission,
// not by Next.js. The browser serializes the fields into a query string and navigates to /admin/orders?query=...
// as a normal document navigation. Next.js's client-side router never sees it, so there's no soft navigation.
//
// For this reason, it feels kind of hacky...
//
///////////////////////////////////////////////////////////////////////////

export const DEPRECATED_AdminSearch = () => {
  const pathname = usePathname()
  const searchParams = useSearchParams()

  /* ======================
        state & refs
  ====================== */

  const [queryValue, setQueryValue] = useState(searchParams.get('query') || '')

  /* ======================
        formAction
  ====================== */

  const formAction = pathname.includes('/admin/orders')
    ? '/admin/orders'
    : pathname.includes('/admin/users')
      ? '/admin/users'
      : '/admin/products'

  /* ======================
        useEffect()
  ====================== */

  useEffect(() => {
    setQueryValue(searchParams.get('query') || '')
  }, [searchParams])

  /* ======================
          return
  ====================== */

  return (
    <form
      // eslint-disable-next-line
      action={formAction}
      method='GET'
    >
      <Input
        inputProps={{
          className: 'md:w-25 lg:w-75',
          fieldSize: 'sm',
          name: 'query',
          onChange: (e) => setQueryValue(e.target.value),
          placeholder: 'Search...',
          value: queryValue
        }}
      />
      <button className='sr-only' type='submit'>
        Search
      </button>
    </form>
  )
}
