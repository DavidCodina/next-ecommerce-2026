'use server'

import { prisma } from '@/lib/db/prisma'
import { codes, serializeData } from '@/utils'
import { getServerSession } from '@/server-utils'
// import { z } from 'zod'

/* ========================================================================

======================================================================== */

export async function adminUpdateOrderToDelivered(orderId: string) {
  // # Validate orderId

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

    if (!order.paymentStatus.paidAt) {
      return {
        code: codes.CONFLICT,
        data: null,
        message: "An order can't be marked as delivered until it's paid.",
        success: false
      }
    }

    const updatedOrder = await prisma.order.update({
      where: { id: orderId },
      data: {
        isDelivered: true,
        deliveredAt: new Date()
      }
    })

    // Never use revalidatePath(). Instead use router.refresh() where consumed.
    // ❌ revalidatePath(`/order/${orderId}`)

    const serializedData = serializeData(updatedOrder)

    return {
      code: codes.UPDATED,
      data: serializedData,
      message: 'The order has been updated as delivered.',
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

export type AdminUpdateOrderToDeliveredResponse = ReturnType<typeof adminUpdateOrderToDelivered>
export type AdminUpdateOrderToDeliveredResolvedResponse = Awaited<AdminUpdateOrderToDeliveredResponse>
export type AdminUpdateOrderToDeliveredData = AdminUpdateOrderToDeliveredResolvedResponse['data']
