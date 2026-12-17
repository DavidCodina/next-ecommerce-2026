'use server'
// import { z } from 'zod'

import { prisma } from '@/lib/db/prisma'
import { codes, serializeData } from '@/utils'
import { getServerSession } from '@/server-utils'

import type { ShippingAddress } from '@/types'

// # Add types here for getOrderById()

function isShippingAddress(value: unknown): value is ShippingAddress {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const obj = value as Record<string, unknown>

  return (
    typeof obj.fullName === 'string' &&
    typeof obj.streetAddress === 'string' &&
    typeof obj.city === 'string' &&
    typeof obj.postalCode === 'string' &&
    typeof obj.country === 'string'
  )
}

/* ========================================================================

======================================================================== */
// # Used by OrderDetailsPage. However, it's called directly in
// # the top-level RSC, so it may not need to be a server action.
// #  Also Used by PageStripePaymentStatus in top-level RSC

// ! We NEED authoriztion on this. The user either needs to be an admin or the owner.
export async function getOrderById(orderId: string) {
  try {
    /* ======================
            Auth
    ====================== */

    const session = await getServerSession()

    if (!session) {
      return {
        code: codes.UNAUTHORIZED,
        data: null,
        message: 'User must be authenticated.',
        success: false
      }
    }

    /* ======================
        Existence Check
    ====================== */

    const order = await prisma.order.findFirst({
      where: {
        id: orderId
      },
      include: {
        orderItems: true,
        user: { select: { name: true, email: true } }
      }
    })

    if (!order) {
      return {
        code: codes.NOT_FOUND,
        data: null,
        message: 'fail',
        success: false
      }
    }

    /* ======================

    ====================== */
    ///////////////////////////////////////////////////////////////////////////
    //
    // Note: at this point Prisma and TypeScript think that order.shippingAddress
    // could be null. Initially the schema.prisma sets shippingAddress to Json,
    // which is essentially:
    //
    //   type JsonValue = string | number | boolean | JsonObject | JsonArray | null
    //
    // Then in src/lib/db/prisma.ts it's improved slightly to this. Notice that we still
    // keep the null part just to be on the safe side.
    //
    //   order: {
    //     shippingAddress: {
    //       compute(order) { return order.shippingAddress as ShippingAddress | null }
    //     }
    //   }
    //
    // The trade-off is that the actual Order type in types.ts ends up being at odds
    // with the inferred type coming back from Prisma. To prevent the TS error of
    // "Types of property 'shippingAddress' are incompatible.", you need to either
    // do something like this in components:
    //
    //   <OrderDetailsTable
    //     order={{
    //       ...order,
    //       shippingAddress: order.shippingAddress as ShippingAddress
    //     }}
    //   />
    //
    // Or handle it here, closer to the source by casting:
    //
    //   const serializedOrder = serializeData({ ...order, shippingAddress: order.shippingAddress as ShippingAddress })
    //
    // Or better yet with a type guard.
    // # Even better if we could somehow get Prisma/Postgres to have better type safety and type inference.
    //
    ///////////////////////////////////////////////////////////////////////////

    // In theory, this should never happen. It's only used here for proper type inference.
    const shippingAddress = order.shippingAddress
    if (!isShippingAddress(shippingAddress)) {
      return {
        code: codes.INTERNAL_SERVER_ERROR,
        data: null,
        message: 'The order was missing the `shippingAddress`',
        success: false
      }
    }

    const serializedOrder = serializeData({ ...order, shippingAddress })

    return {
      code: codes.OK,
      data: serializedOrder,
      message: 'success',
      success: true
    }
  } catch {
    return {
      code: codes.INTERNAL_SERVER_ERROR,
      data: null,
      message: 'Internal Server Error.',
      success: false
    }
  }
}
