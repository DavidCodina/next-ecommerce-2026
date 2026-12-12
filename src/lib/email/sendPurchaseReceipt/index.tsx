import { Resend } from 'resend'
import { SENDER_EMAIL, APP_NAME } from '@/lib/constants'

import PurchaseReceiptEmail from './PurchaseReceiptEmail'
import type { AugmentedOrder } from './types'

const resend = new Resend(process.env.RESEND_API_KEY as string)
const isDev = process.env.NODE_ENV === 'development'

/* ========================================================================

======================================================================== */
// Note: verifying that this works is easiest to do against PayPal. Why?
// The Stripe flow is dependent on the Stripe webhook working, and currently
// it only works when deployed to the live Vercel instance (i.e., no localhost).

export const sendPurchaseReceipt = async ({ order }: { order: AugmentedOrder }) => {
  await resend.emails.send({
    // The SENDER_EMAIL const is set to: process.env.SENDER_EMAIL || 'onboarding@resend.dev' )
    from: `${APP_NAME} <${SENDER_EMAIL}>`,
    // During development, the order.user.email can only be the same email as the one
    // associated to the actual Resend account (i.e. the one used to login into Resend).
    to: isDev ? ['delivered@resend.dev', order.user.email] : order.user.email,
    subject: `Order Confirmation ${order.id}`,
    react: <PurchaseReceiptEmail order={order} />
  })
}
