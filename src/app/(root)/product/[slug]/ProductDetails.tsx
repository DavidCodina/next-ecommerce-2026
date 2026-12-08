import { Badge, Card, CardContent } from '@/components'
import { ProductPrice } from '@/components/product/ProductPrice'
import { Rating } from '@/components/product/Rating'
import { ProductImages } from '@/components/product/ProductImages'

import { AddToCartButton } from './AddToCartButton'
import { getMyCart } from '@/server-functions'
import type { Product } from '@/types'

type ProductDetailsProps = {
  product: Product
}

/* ========================================================================

======================================================================== */

export const ProductDetails = async ({ product }: ProductDetailsProps) => {
  // # I would rather do this in the top-level page.tsx
  const { data: cart /* code */ } = await getMyCart()

  /* ======================
          return
  ====================== */

  return (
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
        <div className='mb-10'>
          <p className='mb-4'>
            {product.brand} {product.category}
          </p>

          <h2 className='text-primary mb-2 text-xl font-bold'>{product.name}</h2>

          <div className='mb-6 flex flex-wrap items-center gap-2'>
            <Rating value={Number(product.rating)} />
            {product.numReviews === 1 ? (
              <p className='text-muted-foreground'>({product.numReviews} Review)</p>
            ) : (
              <p className='text-muted-foreground'>({product.numReviews} Reviews)</p>
            )}
          </div>

          <div className='flex flex-col gap-3 sm:flex-row sm:items-center'>
            <ProductPrice
              value={Number(product.price)}
              className='bg-primary border-primary-700 dark:border-primary-200 w-fit rounded-full border px-5 py-1 text-white'
            />
          </div>
        </div>

        <div>
          <p className='text-primary font-semibold'>Description</p>
          <p>{product.description}</p>
        </div>
      </div>

      {/* =====================
              Action Column 
        ===================== */}

      <div>
        <Card className='border-primary shadow-sm'>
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
  )
}
