export type SearchParams = Promise<{
  query?: string
  category?: string
  price?: string
  rating?: string
  sort?: string
  page?: string
}>

export type ResolvedSearchParams = Awaited<SearchParams>

export type Category = { _count: number; category: string }
