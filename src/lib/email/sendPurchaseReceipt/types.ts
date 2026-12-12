import type { Order, OrderItem } from '@/types'

export type AugmentedOrder = Omit<Order, 'user' | 'orderItems'> & {
  user: { name: string; email: string }
  orderItems: OrderItem[]
}
