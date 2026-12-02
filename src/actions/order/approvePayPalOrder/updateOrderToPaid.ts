import 'server-only'

// No need for 'use server' here. This is not intended as an action.
// Rather, it's an abstraction of logic from the approvePayPalOrder action.
// 'use server'

import { prisma } from '@/lib/db/prisma'
// # import { sendPurchaseReceipt } from '@/email';

import {
  PaymentResult
  // ShippingAddress
} from '@/types'

// # Add types here...

type UpdateOrderToPaidInput = {
  orderId: string
  paymentResult?: PaymentResult
}

/* ========================================================================

======================================================================== */

export const updateOrderToPaid = async ({ orderId, paymentResult }: UpdateOrderToPaidInput) => {
  // Get order from database
  const order = await prisma.order.findFirst({
    where: {
      id: orderId
    },
    include: {
      orderItems: true
    }
  })

  if (!order) throw new Error('Order not found.')
  if (order.isPaid) throw new Error('Order is already paid.')

  // Transaction to update order and account for product stock
  await prisma.$transaction(async (tx) => {
    // Iterate over products and update stock
    for (const item of order.orderItems) {
      await tx.product.update({
        where: { id: item.productId },
        data: { stock: { increment: -item.qty } }
      })
    }

    // Set the order to paid
    await tx.order.update({
      where: { id: orderId },
      data: {
        isPaid: true,
        paidAt: new Date(),
        paymentResult
      }
    })
  })

  // Get updated order after transaction
  const updatedOrder = await prisma.order.findFirst({
    where: { id: orderId },
    include: {
      orderItems: true,
      user: { select: { name: true, email: true } }
    }
  })

  if (!updatedOrder) throw new Error('Order not found.')

  // # sendPurchaseReceipt({
  // #   order: {
  // #     ...updatedOrder,
  // #     shippingAddress: updatedOrder.shippingAddress as ShippingAddress,
  // #     paymentResult: updatedOrder.paymentResult as PaymentResult
  // #   }
  // # })
}
