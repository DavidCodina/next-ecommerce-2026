'use client'

import Image from 'next/image'
import Link from 'next/link'

import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  // CarouselIndicators,
  CarouselPlayPause,
  CarouselProgress
} from '@/components'

import type { Product } from '@/types'

/* ========================================================================
                        
======================================================================== */

export const ProductCarousel = ({ data }: { data: Product[] }) => {
  const productsWithBanner = data.filter((product): product is Product & { banner: string } => Boolean(product.banner))

  if (productsWithBanner.length === 0) {
    return null
  }

  /* ======================
          return
  ====================== */

  return (
    <Carousel
      // 'overflow-hidden generally isn't a good idea because it will prevent controls and/or indicators
      // from showing if they are outside of the container.
      className='mx-auto mt-6 mb-12 w-full max-w-250 overflow-hidden rounded-lg'

      // https://www.embla-carousel.com/api/options/#duration
      // Note: Duration is not in milliseconds because Embla uses an attraction physics simulation when
      // scrolling instead of easings. Only values between 20-60 are recommended.
      options={{
        duration: 40,
        // https://www.embla-carousel.com/api/options/#loop
        loop: true,
        startIndex: 0
      }}
      playOnInit
      autoplayDelay={1000 * 5}
    >
      <CarouselContent style={{ border: '1px solid black', borderRadius: 25 }}>
        {productsWithBanner.map((product) => (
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
                  <h2 className='bg-linear-[to_right,transparent,rgba(0,0,0,0.5)_40%,rgba(0,0,0,0.5)_60%,transparent] px-8 text-2xl font-bold text-white'>
                    {product.name}
                  </h2>
                </div>
              </div>
            </Link>
          </CarouselItem>
        ))}
      </CarouselContent>

      <CarouselPlayPause />

      <CarouselPrevious />

      <CarouselNext />

      {/* <CarouselIndicators /> */}

      <CarouselProgress />
    </Carousel>
  )
}
