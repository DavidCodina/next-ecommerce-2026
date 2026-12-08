import { notFound } from 'next/navigation'

import { Page, PageContainer } from '@/components'

import { getServerSession } from '@/server-utils'
import { getProductBySlug } from '@/server-functions'
import { getReviews } from '@/actions'
import { ProductDetails } from './ProductDetails'
import { CustomerReviews } from './CustomerReviews'

type Params = Promise<{ slug: string }>

type PageProps = {
  params: Params
}

/* ========================================================================

======================================================================== */

export const instant = false

const ProductDetailsPage = async (props: PageProps) => {
  const { slug } = await props.params
  const session = await getServerSession()
  const userIdOrUndefined = session?.user.id

  // # Update this action to use the correct ResBody syntax (if it isn't already).
  const { data: product } = await getProductBySlug(slug)

  // # Don't do this! Or at the very least create a localized not-found.tsx
  if (!product) {
    notFound()
  }

  const reviewsResponse = await getReviews(product.id)

  /* ======================
          return
  ====================== */

  return (
    <Page>
      <PageContainer>
        <div className='space-y-8'>
          <ProductDetails product={product} />

          <CustomerReviews
            reviewsResponse={reviewsResponse}
            userId={userIdOrUndefined}
            productId={product.id}
            productSlug={product.slug}
          />
        </div>
      </PageContainer>
    </Page>
  )
}

export default ProductDetailsPage
