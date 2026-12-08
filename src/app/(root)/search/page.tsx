import { getAllProducts } from '@/server-functions'
import { getProductCategories } from '@/actions'
import { ProductCard } from '@/components/product/ProductCard'
import { Page, PageContainer, Title } from '@/components'
import { SearchFilterSortDrawer } from './SearchFilterSortDrawer'
import { DEFAULT_SEARCH_PARAMS } from './utils'

import type { SearchParams } from './types'

type SearchPageProps = {
  searchParams: SearchParams
}

/* ========================================================================

======================================================================== */

export const instant = false

const SearchPage = async (props: SearchPageProps) => {
  const searchParams = await props.searchParams
  const {
    query = DEFAULT_SEARCH_PARAMS.query,
    category = DEFAULT_SEARCH_PARAMS.category,
    price = DEFAULT_SEARCH_PARAMS.price,
    rating = DEFAULT_SEARCH_PARAMS.rating,
    sort = DEFAULT_SEARCH_PARAMS.sort,
    page = DEFAULT_SEARCH_PARAMS.page
  } = searchParams

  /* ======================
        Get Data
  ====================== */
  // Todo: Make this parallel fetching instead.

  const { data: productsData } = await getAllProducts({
    query,
    category,
    price,
    rating,
    sort,
    page: Number(page)
  })

  const { data: categories } = await getProductCategories()

  /* ======================
      renderProducts()
  ====================== */

  const renderProducts = () => {
    if (!productsData || !Array.isArray(productsData.products) || productsData.products.length === 0) {
      // # Give this an <Alert />
      return <div>No products found</div>
    }

    const { products } = productsData
    return products.map((product) => <ProductCard key={product.id} product={product} />)
  }

  /* ======================
          return
  ====================== */
  // # Review grid implementation
  return (
    <Page>
      <PageContainer>
        <Title
          as='h2'
          style={{
            marginBottom: 50,
            textAlign: 'center'
          }}
        >
          SEARCH PRODUCTS
        </Title>
        <SearchFilterSortDrawer categories={categories} searchParams={searchParams} />
        <div className='grid grid-cols-1 gap-4 md:grid-cols-3'>{renderProducts()}</div>
      </PageContainer>
    </Page>
  )
}

export default SearchPage
