import { Resend } from 'resend'
import { SENDER_EMAIL, APP_NAME } from '@/lib/constants'

import PurchaseReceiptEmail from './PurchaseReceiptEmail'
import type { AugmentedOrder } from './types'

const resend = new Resend(process.env.RESEND_API_KEY as string)
const isDev = process.env.NODE_ENV === 'development'

/* ========================================================================

======================================================================== */

export const sendPurchaseReceipt = async ({ order }: { order: AugmentedOrder }) => {
  await resend.emails.send({
    // The SENDER_EMAIL const is set to: process.env.SENDER_EMAIL || 'onboarding@resend.dev' )
    from: `${APP_NAME} <${SENDER_EMAIL}>`,
    to: isDev ? ['delivered@resend.dev'] : order.user.email,
    subject: `Order Confirmation ${order.id}`,
    react: (
      <PurchaseReceiptEmail
      // # order={order}
      />
    )
  })
}
