import type { ResolvedSearchParams } from './types'

/* ======================

====================== */

export const DEFAULT_SEARCH_PARAMS = {
  query: 'all',
  category: 'all',
  price: 'all',
  rating: 'all',
  sort: 'newest',
  page: '1'
} as const

/* ======================

====================== */

type GetFilterUrlInput = {
  searchParams: ResolvedSearchParams
  newCategory?: string
  newPrice?: string
  newSort?: string
  newRating?: string
  newPage?: string
}

type GetFilterUrl = (input: GetFilterUrlInput) => string

export const getFilterUrl: GetFilterUrl = ({ searchParams, newCategory, newPrice, newSort, newRating, newPage }) => {
  const {
    query = DEFAULT_SEARCH_PARAMS.query,
    category = DEFAULT_SEARCH_PARAMS.category,
    price = DEFAULT_SEARCH_PARAMS.price,
    rating = DEFAULT_SEARCH_PARAMS.rating,
    sort = DEFAULT_SEARCH_PARAMS.sort,
    page = DEFAULT_SEARCH_PARAMS.page
  } = searchParams

  const newParams = {
    query: query,
    category: newCategory || category,
    price: newPrice || price,
    rating: newRating || rating,
    sort: newSort || sort,
    page: newPage || page
  }

  return `/search?${new URLSearchParams(newParams).toString()}`
}
