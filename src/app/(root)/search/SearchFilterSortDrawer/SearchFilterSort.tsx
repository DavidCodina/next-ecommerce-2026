import Link from 'next/link'
import { RotateCw } from 'lucide-react'

import { DEFAULT_SEARCH_PARAMS, getFilterUrl } from '../utils'
import { Search } from './Search'
import { Button } from '@/components'

import type { Category, ResolvedSearchParams } from '../types'

/* ======================

====================== */

const prices = [
  {
    name: '$1 to $50',
    value: '1-50'
  },
  {
    name: '$51 to $100',
    value: '51-100'
  },
  {
    name: '$101 to $200',
    value: '101-200'
  },
  {
    name: '$201 to $500',
    value: '201-500'
  },
  {
    name: '$501 to $1000',
    value: '501-1000'
  }
]

const ratings = [4, 3, 2, 1]

const sortOrders = ['newest', 'lowest', 'highest', 'rating']

type SearchFilterSortProps = {
  categories: Category[] | null | undefined
  searchParams: ResolvedSearchParams
}

/* ========================================================================

======================================================================== */

export const SearchFilterSort = async ({ categories, searchParams }: SearchFilterSortProps) => {
  /* ======================
      renderCategories()
  ====================== */

  const renderCategories = () => {
    if (!Array.isArray(categories) || categories.length === 0) {
      return null
    }

    return categories.map((x) => (
      <li key={x.category}>
        <Link
          className={`${searchParams.category === x.category && 'font-bold'}`}
          href={getFilterUrl({
            searchParams,
            newCategory: x.category
          })}
        >
          {x.category}
        </Link>
      </li>
    ))
  }

  /* ======================
          return
  ====================== */

  return (
    <section className='flex h-full w-65 flex-col pt-4'>
      {/* Search */}

      <div className='flex gap-2 px-4'>
        <Search />
        <Button asChild isIcon size='sm'>
          <Link
            aria-label='Clear all search filters'
            href='/search'

            title='Clear all search filters'
          >
            <RotateCw aria-hidden='true' />
          </Link>
        </Button>
      </div>

      <div className='min-h-0 flex-1 space-y-6 overflow-y-auto px-4 pt-6 pb-4'>
        {/* Category */}

        <div>
          <h2 className='text-primary text-xl font-semibold'>CATEGORY</h2>

          <ul className='text-secondary space-y-1'>
            <li>
              <Link
                className={`${(searchParams.category === DEFAULT_SEARCH_PARAMS.category || searchParams.category === '') && 'font-bold'}`}
                href={getFilterUrl({
                  searchParams,
                  newCategory: DEFAULT_SEARCH_PARAMS.category
                })}
              >
                All
              </Link>
            </li>
            {renderCategories()}
          </ul>
        </div>

        {/* Price */}

        <div>
          <h2 className='text-primary text-xl font-semibold'>PRICE</h2>

          <ul className='text-secondary space-y-1'>
            <li>
              <Link
                className={`${searchParams.price === DEFAULT_SEARCH_PARAMS.price && 'font-bold'}`}
                href={getFilterUrl({
                  searchParams,
                  newPrice: DEFAULT_SEARCH_PARAMS.price
                })}
              >
                All
              </Link>
            </li>
            {prices.map((p) => (
              <li key={p.value}>
                <Link
                  className={`${searchParams.price === p.value && 'font-bold'}`}
                  href={getFilterUrl({
                    searchParams,
                    newPrice: p.value
                  })}
                >
                  {p.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Rating */}

        <div>
          <h2 className='text-primary text-xl font-semibold'>RATING</h2>

          <ul className='text-secondary space-y-1'>
            <li>
              <Link
                className={`${searchParams.rating === DEFAULT_SEARCH_PARAMS.rating && 'font-bold'}`}
                href={getFilterUrl({
                  searchParams,
                  newRating: DEFAULT_SEARCH_PARAMS.rating
                })}
              >
                All
              </Link>
            </li>

            {ratings.map((r) => (
              <li key={r}>
                <Link
                  className={`${searchParams.rating === r.toString() && 'font-bold'}`}
                  href={getFilterUrl({
                    searchParams,
                    newRating: `${r}`
                  })}
                >
                  {`${r}+ stars`}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Sort By */}

        <div>
          <h2 className='text-primary text-xl font-semibold'>SORT BY</h2>

          <ul className='text-secondary space-y-1'>
            {sortOrders.map((item) => {
              return (
                <li key={item}>
                  <Link
                    className={`${searchParams.sort === item && 'font-bold'}`}
                    href={getFilterUrl({
                      searchParams,
                      newSort: item
                    })}
                  >
                    {item}
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </section>
  )
}
