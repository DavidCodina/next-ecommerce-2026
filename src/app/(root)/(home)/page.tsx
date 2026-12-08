import { connection } from 'next/server'

import { ProductList } from '@/components/product/ProductList'
import { getLatestProducts } from './getLatestProducts'
import { getFeaturedProducts } from './getFeaturedProducts'
import { Page, PageContainer } from '@/components'
import { ProductCarousel } from './ProductCarousel'
import { ViewAllProductsButton } from './ViewAllProductsButton'

// import sampleData from '@/lib/db/sample-data'

/* ========================================================================

======================================================================== */

export const instant = false

const Home = async () => {
  ///////////////////////////////////////////////////////////////////////////
  //
  // ❌ Error: Route "/": Next.js encountered the unstable value `require('node:crypto').randomBytes(size)` while prerendering.
  //
  // This error comes from Next’s Cache Components prerendering rules.
  // Next tries to prerender / into a static shell. While doing that it runs getLatestProducts().
  // Prisma internally calls crypto.randomBytes() when it runs a query, and Next flags that as an unstable value.
  //
  // A random value or a DB result baked into a static page would be frozen at build time, so Next refuses to guess what you want.
  // It makes you choose one of three options:
  //
  //   - [dynamic] Render at request time by adding a dynamic data access (e.g. `await connection()`) before this call
  //   - [cache] Prerender and cache the value with `"use cache"`
  //   - [client] Render the value on the client with `"use client"`
  //
  // export const instant = false on the top-level pages makes no difference here.
  // It's a different issue entirely.
  //
  // In practice, with cacheComponents:true, any Prisma query that runs during render
  // will trigger this error unless something dynamic comes first. findMany, findUnique,
  // count, and the rest all behave the same way.
  //
  ///////////////////////////////////////////////////////////////////////////
  await connection() // Opt into request-time rendering.

  const latestProducts = await getLatestProducts()
  const { data: featuredProducts } = await getFeaturedProducts()

  /* ======================
          return
  ====================== */
  return (
    <Page>
      <PageContainer>
        {Array.isArray(featuredProducts) && featuredProducts.length > 0 && <ProductCarousel data={featuredProducts} />}

        <ProductList
          data={latestProducts}
          // data={sampleData.products as any}
          title='Newest Arrivals'
        />

        <ViewAllProductsButton className='mx-auto flex px-8' />
      </PageContainer>
    </Page>
  )
}

export default Home
