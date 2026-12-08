'use server'
// import { z } from 'zod'

import { prisma } from '@/lib/db/prisma'
import {
  codes
  // serializeData
} from '@/utils'

import { paypal } from '@/lib/paypal'
import { getServerSession } from '@/server-utils'

// # Add types here...

/* ========================================================================

======================================================================== */
// Used in  src/app/(root)/order/[id]/OrderDetailsTable.tsx

export async function createPayPalOrder(orderId: string) {
  try {
    const session = await getServerSession()

    if (!session) {
      return {
        code: codes.UNAUTHORIZED,
        data: null,
        message: 'User must be authenticated.',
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
        message: 'fail',
        success: false
      }
    }

    const userId = session.user.id
    const isAdmin = session.user.role === 'ADMIN'
    const isOwner = userId === order.userId

    // Alternatively, to be more opaque you could send back codes.NOT_FOUND.
    if (!isAdmin && !isOwner) {
      return {
        code: codes.FORBIDDEN,
        data: null,
        message: 'fail',
        success: false
      }
    }

    // Create PayPal order
    const paypalOrder = await paypal.createOrder(Number(order.totalPrice))

    // Update order with paypalOrder.id
    const _updatedOrder = await prisma.order.update({
      where: { id: orderId },
      data: {
        paymentResult: {
          id: paypalOrder.id,
          emailAddress: '',
          // At this point we leave empty because it's not completed yet.
          // However, this is kind of confusing to me. It may make more sense
          // to have a status of unpaid.
          status: '',
          pricePaid: 0 // At this point it's not payed for yet.
        }
      }
    })

    return {
      code: codes.CREATED,
      data: { paypalOrderId: paypalOrder.id },
      message: 'PayPal order created.',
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
