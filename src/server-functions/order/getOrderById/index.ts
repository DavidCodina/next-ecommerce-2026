import 'server-only'

// import { z } from 'zod'
import { prisma } from '@/lib/db/prisma'
import { codes, serializeData } from '@/utils'
import { getServerSession } from '@/server-utils'

import type { ShippingAddress } from '@/types'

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
// Used by OrderDetailsPage and PageStripePaymentStatus.

export async function getOrderById(orderId: string) {
  try {
    /* ======================
          Authentication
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

    const user = session.user
    const isAdmin = user.role === 'ADMIN'
    const isOwner = orderId === user.id

    /* ======================
          Authorization
    ====================== */
    // As a best practice, it's better to be opaque here, rather than
    // exposing that an order id is valid to a potential bad actor.

    const isAuthorized = isOwner || isAdmin

    if (!isAuthorized) {
      return {
        code: codes.NOT_FOUND,
        data: null,
        message: 'Resource not found.',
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
        message: 'Order not found.',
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

export type GetOrderByIdResponse = ReturnType<typeof getOrderById>
export type GetOrderByIdResolvedResponse = Awaited<GetOrderByIdResponse>
export type GetOrderByIdResolvedResponseData = GetOrderByIdResolvedResponse['data']
