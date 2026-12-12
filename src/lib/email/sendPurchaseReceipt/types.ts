import { updateOrderToPaid } from '@/server-functions'

type UpdatedOrderData = Awaited<ReturnType<typeof updateOrderToPaid>>['data']
type UpdateOrderNonNullableData = NonNullable<UpdatedOrderData>

///////////////////////////////////////////////////////////////////////////
//
// The updateOrderToPaid server-only function does this:
//
//   if (!returnUpdatedOrder) return null
//
//   return tx.order.findUniqueOrThrow({
//     where: { id: orderId },
//     include: {
//       orderItems: true,
//       user: { select: { name: true, email: true } }
//     }
//   })
//
// Here we could manually mimic the shape:
//
//   import type { Order, OrderItem } from '@/types'
//
//   export type AugmentedOrder = Omit<Order, 'user' | 'orderItems'> & {
//     user: { name: string; email: string }
//     orderItems: OrderItem[]
//   }
//
// But it's better to infer it dirctly.
//
///////////////////////////////////////////////////////////////////////////

export type AugmentedOrder = UpdateOrderNonNullableData
