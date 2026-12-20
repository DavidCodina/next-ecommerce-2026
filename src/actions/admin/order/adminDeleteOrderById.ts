'use server'
// import { z } from 'zod'

import { prisma } from '@/lib/db/prisma'
import { codes, serializeData } from '@/utils'
import { getServerSession } from '@/server-utils'

/* ========================================================================

======================================================================== */
// ⚠️ This is probably a feature you don't want in a production app.
// Not even admins should be allowed to delete orders. From a business
// perspective that would be very bad. You could provide the ability to
// mark an order as archived or soft delete an order, but outright
// deleting an order is a bad idea.

export async function adminDeleteOrderById(orderId: string) {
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

    // Existence check. If you don't do this, then the order.delete() call
    // would simply error out, and you'd get a more generic code/message.
    const orderExists = await prisma.order.findFirst({
      where: { id: orderId }
    })

    if (!orderExists) {
      return {
        code: codes.NOT_FOUND,
        data: null,
        message: 'Order not found.',
        success: false
      }
    }

    const deletedOrder = await prisma.order.delete({ where: { id: orderId } })
    const serializedOrder = serializeData(deletedOrder)

    return {
      code: codes.DELETED,
      data: serializedOrder,
      message: 'Order deleted.',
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

export type AdminDeleteOrderByIdResponse = ReturnType<typeof adminDeleteOrderById>
export type AdminDeleteOrderByIdResolvedResponse = Awaited<AdminDeleteOrderByIdResponse>
export type AdminDeleteOrderByIdResolvedResponseData = AdminDeleteOrderByIdResolvedResponse['data']
