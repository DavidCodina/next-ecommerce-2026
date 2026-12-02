import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { getProductBySlug } from '@/server-functions'

import { Badge, Card, CardContent } from '@/components'
import { ProductPrice } from '@/components/product/ProductPrice'
import { Rating } from '@/components/product/Rating'
import { ProductImages } from '@/components/product/ProductImages'

import { AddToCartButton } from './AddToCartButton'
import { getMyCart } from '@/server-functions'
// # import ReviewList from './review-list'
import { auth } from '@/lib/auth'

type ContentProps = {
  params: Promise<{ slug: string }>
}

/* ========================================================================

======================================================================== */

export const Content = async (props: ContentProps) => {
  const { slug } = await props.params

  //# Update this action to use the correct ResBody syntax.
  const { data: product } = await getProductBySlug(slug)

  // ! Don't do this!
  if (!product) {
    notFound()
  }

  //! const session = await auth()
  const session = await auth.api.getSession({
    headers: await headers()
  })

  const _userId = session?.user?.id
  const { data: cart /* code */ } = await getMyCart()

  // console.log({ session, product, cart })

  /* ======================

  ====================== */

  const renderSection1 = () => {
    return (
      <section>
        <div className='grid grid-cols-1 md:grid-cols-5'>
          {/* =====================
                Images Column
          ===================== */}

          <div className='col-span-2'>
            <ProductImages images={product.images} />
          </div>

          {/* =====================
                Details Column 
          ===================== */}

          <div className='col-span-2 p-5'>
            <div className='flex flex-col gap-6'>
              <p>
                {product.brand} {product.category}
              </p>

              <h1 className='text-xl font-bold'>{product.name}</h1>

              <Rating value={Number(product.rating)} />

              <p>{product.numReviews} reviews</p>

              <div className='flex flex-col gap-3 sm:flex-row sm:items-center'>
                <ProductPrice
                  value={Number(product.price)}
                  className='w-24 rounded-full bg-green-100 px-5 py-2 text-green-700'
                />
              </div>
            </div>

            <div className='mt-10'>
              <p className='font-semibold'>Description</p>
              <p>{product.description}</p>
            </div>
          </div>

          {/* =====================
                Action Column 
          ===================== */}

          <div>
            <Card className='border-primary'>
              <CardContent
                style={{
                  margin: '8px 0px',
                  padding: '0px 8px'
                }}
              >
                <div className='mb-1 flex items-center justify-between'>
                  <div className='font-semibold'>Price</div>
                  <div>
                    <ProductPrice value={Number(product.price)} />
                  </div>
                </div>

                <div className='mb-2 flex items-center justify-between'>
                  <div className='font-semibold'>Status</div>
                  {product.stock > 0 ? (
                    <Badge variant='primary'>In Stock</Badge>
                  ) : (
                    <Badge variant='destructive'>Out Of Stock</Badge>
                  )}
                </div>

                {product.stock > 0 && (
                  <div className='flex justify-center'>
                    <AddToCartButton
                      cart={cart}
                      item={{
                        productId: product.id,
                        name: product.name,
                        slug: product.slug,
                        price: product.price,
                        qty: 1,
                        image: product.images[0]
                      }}
                    />
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </section>
    )
  }

  /* ======================
          return
  ====================== */

  return (
    <>
      {renderSection1()}

      <section className='mt-10'>
        <h2 className='mb-5 text-2xl font-bold'>Customer Reviews</h2>
        {/* <ReviewList
          userId={userId || ''}
          productId={product.id}
          productSlug={product.slug}
        /> */}
      </section>
    </>
  )
}

// const ContentWithSuspense = (props: ContentProps) => {
//   return (
//     <Suspense fallback={null}>
//       <Content {...props} />
//     </Suspense>
//   )
// }

// export { ContentWithSuspense as Content }
