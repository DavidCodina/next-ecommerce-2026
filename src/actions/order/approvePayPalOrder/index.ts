'use server'

import { revalidatePath } from 'next/cache'
// import { z } from 'zod'

import { prisma } from '@/lib/db/prisma'
import {
  codes
  // serializeData
} from '@/utils'

import { paypal } from '@/lib/paypal'
import { getServerSession } from '@/server-utils'
import { updateOrderToPaid } from './updateOrderToPaid'

// import { PaymentResult } from '@/types'

// # Add types here...

/* ========================================================================

======================================================================== */
///////////////////////////////////////////////////////////////////////////
//
// Used in  src/app/(root)/order/[id]/OrderDetailsTable.tsx
//
// Note: data.orderID is what's specifically exppected by the types for PayPalButtons from '@paypal/react-paypal-js'
// <PayPalButtons createOrder={handleCreatePayPalOrder} onApprove={handleApprovePayPalOrder} />
//
//   type PayPalButtonOnApprove = (data: OnApproveData, actions: OnApproveActions) => Promise<void>;
//
//   type OnApproveData = {
//     billingToken?: string | null
//     facilitatorAccessToken?: string
//     orderID: string
//     payerID?: string | null
//     paymentID?: string | null
//     subscriptionID?: string | null
//     authCode?: string | null
//   }
//
///////////////////////////////////////////////////////////////////////////

export async function approvePayPalOrder(orderId: string, data: { orderID: string }) {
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

    const captureData: any = await paypal.capturePayment(data.orderID)

    if (
      !captureData ||
      typeof captureData !== 'object' ||
      captureData?.id !== order.paymentResult?.id ||
      captureData.status !== 'COMPLETED'
    ) {
      return {
        code: codes.INTERNAL_SERVER_ERROR,
        data: null,
        message: 'Error in PayPal payment.',
        success: false
      }
    }

    // Update order to paid
    await updateOrderToPaid({
      orderId,
      paymentResult: {
        id: captureData.id,
        status: captureData.status,
        emailAddress: captureData.payer.email_address,
        pricePaid: captureData.purchase_units[0]?.payments?.captures[0]?.amount?.value
      }
    })

    // ! I probably don't want to do this...
    // ! Done in video 83 at 5:20.
    revalidatePath(`/order/${orderId}`)

    return {
      code: codes.UPDATED,
      data: null,
      success: true,
      message: 'The order has been paid.'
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
