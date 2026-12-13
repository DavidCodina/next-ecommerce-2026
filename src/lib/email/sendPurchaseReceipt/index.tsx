import { Resend } from 'resend'
import { SENDER_EMAIL, APP_NAME } from '@/lib/constants'

import PurchaseReceiptEmail from './PurchaseReceiptEmail'
import type { AugmentedOrder } from './types'

const resend = new Resend(process.env.RESEND_API_KEY as string)
// const isDev = process.env.NODE_ENV === 'development'

/* ========================================================================

======================================================================== */
// Note: verifying that this works is easiest to do against PayPal. Why?
// The Stripe flow is dependent on the Stripe webhook working, and currently
// it only works when deployed to the live Vercel instance (i.e., no localhost).

export const sendPurchaseReceipt = async ({ order }: { order: AugmentedOrder }) => {
  try {
    // Todo: Test resendError by making a purchase order against
    // # an email that is NOT the associated Resend account email.
    const {
      data: _resendData,
      error: resendError
      // headers: _headers
    } = await resend.emails.send({
      // The SENDER_EMAIL const is set to: process.env.SENDER_EMAIL || 'onboarding@resend.dev' )
      from: `${APP_NAME} <${SENDER_EMAIL}>`,
      ///////////////////////////////////////////////////////////////////////////
      //
      // During development, the order.user.email can only be the same email as the one
      // associated to the actual Resend account (i.e. the one used to login into Resend).
      //
      // Moreover, switching the SENDER_EMAIL environment variable to the live Vercel
      // deployment URL (i.e., https://next-ecommerce-2026.vercel.app) still won't allow
      // one to send emails to anyone. Why? The `from` address has to be an email address on
      // a domain that's been verified with Resend, and a Vercel URL isn't an email address
      // or a domain we own.
      //
      ///////////////////////////////////////////////////////////////////////////
      // to: isDev ? 'delivered@resend.dev' : order.user.email,
      to: order.user.email,
      subject: `Order Confirmation ${order.id}`,
      react: <PurchaseReceiptEmail order={order} />
    })

    if (resendError) {
      console.error('Resend ErrorResponse from within sendPurchaseReceipt():', resendError)
    }
  } catch (err) {
    console.error('Unexpected error from within sendPurchaseReceipt():', err)
  }
}
