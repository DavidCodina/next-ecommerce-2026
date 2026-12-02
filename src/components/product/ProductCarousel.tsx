'use client'

import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from '@/components/ui/carousel'
import { Product } from '@/types'
import Autoplay from 'embla-carousel-autoplay'
import Link from 'next/link'
import Image from 'next/image'

/* ========================================================================

======================================================================== */

export const ProductCarousel = ({ data }: { data: Product[] }) => {
  const productsWithBanner = data.filter((product): product is Product & { banner: string } => Boolean(product.banner))

  if (productsWithBanner.length === 0) {
    return null
  }

  return (
    <Carousel
      className='mx-auto mt-6 mb-12 w-full max-w-250 overflow-hidden rounded-lg'
      opts={{
        loop: true
      }}
      plugins={[
        Autoplay({
          delay: 10000,
          stopOnInteraction: true,
          stopOnMouseEnter: true
        })
      ]}
    >
      <CarouselContent>
        {productsWithBanner.map((product: Product) => {
          return (
            <CarouselItem key={product.id}>
              <Link href={`/product/${product.slug}`}>
                <div className='relative mx-auto'>
                  <Image
                    src={product.banner!}
                    alt={product.name}
                    height='0'
                    width='0'
                    sizes='100vw'
                    className='h-auto w-full'
                  />
                  <div className='absolute inset-0 flex items-end justify-center'>
                    <h2 className='bg-opacity-50 bg-gray-900 px-2 text-2xl font-bold text-white'>{product.name}</h2>
                  </div>
                </div>
              </Link>
            </CarouselItem>
          )
        })}
      </CarouselContent>
      <CarouselPrevious />
      <CarouselNext />
    </Carousel>
  )
}
