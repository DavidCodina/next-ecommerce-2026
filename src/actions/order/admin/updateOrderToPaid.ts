'use server'

import { prisma } from '@/lib/db/prisma'
import { codes, serializeData } from '@/utils'
import { getServerSession } from '@/server-utils'
// import { z } from 'zod'
import type { PaymentResult } from '@/types'

// # Add types here

/* ========================================================================

======================================================================== */

export async function updateOrderToPaid({
  orderId,
  paymentResult
}: {
  orderId: string
  paymentResult?: PaymentResult
}) {
  // # Validate orderId, maybe paymentResult

  try {
    const session = await getServerSession()

    // Authentication check
    if (!session) {
      return {
        code: codes.UNAUTHORIZED,
        data: null,
        message: 'User must be authenticated.',
        success: false
      }
    }

    // Authorization check
    const isAdmin = session.user.role === 'ADMIN'
    if (!isAdmin) {
      return {
        code: codes.FORBIDDEN,
        data: null,
        message: 'User must be an admin.',
        success: false
      }
    }

    // Get order from database
    const order = await prisma.order.findFirst({
      where: {
        id: orderId
      },
      include: {
        orderItems: true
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

    if (order.isPaid) {
      return {
        code: codes.CONFLICT,
        data: null,
        message: 'The order has already been paid',
        success: false
      }
    }

    /* ======================
         Transaction
    ====================== */
    // Transaction to update order and account for product stock

    const getUpdatedOrder = async () => {
      try {
        const result = await prisma.$transaction(async (tx) => {
          for (const item of order.orderItems) {
            await tx.product.update({
              where: { id: item.productId },
              data: { stock: { decrement: item.qty } }
            })
          }

          return await tx.order.update({
            where: { id: orderId },
            data: {
              isPaid: true,
              paidAt: new Date(),
              paymentResult
            },
            include: {
              orderItems: true,
              user: { select: { name: true, email: true } }
            }
          })
        })

        return result
      } catch {
        // Catch any error thrown from the transaction, then return null
        // null is sufficient to then response with an appropriate message.
        // This is better than just letting the transaction go to the catch
        // outer catch block.
        return null
      }
    }
    const updatedOrder = await getUpdatedOrder()

    if (!updatedOrder) {
      return {
        code: codes.INTERNAL_SERVER_ERROR,
        data: null,
        message: 'The order update transaction failed.',
        success: false
      }
    }

    const serializedData = serializeData(updatedOrder)

    return {
      code: codes.UPDATED,
      data: serializedData,
      message: 'The order has been updated as paid.',
      success: true
    }

    // #  sendPurchaseReceipt({
    // #   order: {
    // #     ...updatedOrder,
    // #     shippingAddress: updatedOrder.shippingAddress as ShippingAddress,
    // #     paymentResult: updatedOrder.paymentResult as PaymentResult
    // #   }
    // # })
  } catch {
    return {
      code: codes.INTERNAL_SERVER_ERROR,
      data: null,
      message: 'Internal Server Error.',
      success: false
    }
  }
}
