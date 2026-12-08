import { prisma } from '@/lib/db/prisma'
import { serializeData } from '@/utils'
import { LATEST_PRODUCTS_LIMIT } from '@/lib/constants'

// ! Wrap these in try/catch.

/* ========================================================================

======================================================================== */
///////////////////////////////////////////////////////////////////////////
//
// Gotcha: ❌ return data
//
// Brad Traversy had issues when returning the Prisma object directly.
//
//   const data: {
//     id: string;
//     name: string;
//     slug: string;
//     category: string;
//     images: string[];
//     brand: string;
//     description: string;
//     stock: number;
//     price: Decimal; ⚠️
//     rating: Decimal; ⚠️
//     numReviews: number;
//     isFeatured: boolean;
//     banner: string | null;
//     createdAt: Date;
// }[]
//
// This won't happen when data never crosses the server/client boundary, but
// if it does (e.g., if ProductList is a client component):
//
//   <ProductList data={latestProducts} title='Newest Arrivals' />
//
// Then we get this error:
//
//   Only plain objects can be passed to Client Components from Server Components.
//   Decimal objects are not supported...
//
// Ultimately, this happens because what we're getting back is a Prisma object,
// and in this case the Decimal type is not serializable.
//
///////////////////////////////////////////////////////////////////////////

export const getLatestProducts = async () => {
  const data = await prisma.product.findMany({
    take: LATEST_PRODUCTS_LIMIT,
    orderBy: { createdAt: 'desc' }
  })

  ///////////////////////////////////////////////////////////////////////////
  //
  // serializeData() is set up to give you back a type of unknown.
  // Brad, on the other hand, used generics, so it would give you back
  // the original data type, but that's not correct because it would
  // still be using Prisma model types like Decimal.
  //
  // This would inevitably cause conflicts the the inferred type here
  // clashes with the actual Product type as defined in the types folder.
  //
  // The safest approach is to simply allow it to continue to be unknown then check it
  // with a typeguard when consuming. Alternatively, you can typecast it here.
  // Just make sure it is, in fact, giving you back the data as you typecast it.
  //
  // It's unfortunate that Prisma doesn't have a built-in method like toObject() that
  // would just give you back the data, and preserve/convert the types.
  //
  // Update, now that we're using import { prisma } from '@/db/prisma', both
  // price and rating are converted to strings and this is reflected in the
  // inferred data type. In theory, this could mean that we no longer need the
  // serializeData() function. However, there are other properties on the data
  // prototype that will still cause issues. // ? - Maybe if we used structuredClone() instead?
  //
  //   Only plain objects can be passed to Client Components from Server Components.
  //   Objects with symbol properties like nodejs.util.inspect.custom are not supported.
  //
  ///////////////////////////////////////////////////////////////////////////

  const serialized = serializeData(data)
  return serialized
}
