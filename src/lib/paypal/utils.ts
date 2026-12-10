// https://developer.paypal.com/api/rest/authentication

import 'server-only'

// Note: the sandbox fallback fails safe (live credentials are simply rejected
// by the sandbox), but in production a missing PAYPAL_API_URL will show up as
// confusing auth errors. Make sure it's set in your production environment.
export const paypalApiUrl = process.env.PAYPAL_API_URL || 'https://api-m.sandbox.paypal.com'

const PAYPAL_CLIENT_ID = process.env.PAYPAL_CLIENT_ID
const PAYPAL_APP_SECRET = process.env.PAYPAL_APP_SECRET

/* ========================================================================

======================================================================== */
///////////////////////////////////////////////////////////////////////////
//
// createPayPalAccessToken() is used within paypal.createOrder() and
// paypal.capturePayment(). Originally there was no try/catch and any
// thrown error would bubble up to the consuming function, which would
// then bubble up to the consuming server action and then get swallowed.
//
// Since this is used as a utility within a utility within a server action,
// it's arguably better to just return null instead of throwing an error.
//
// Sample Response:
//
// {
//   "scope": "https://uri.paypal.com/services/invoicing https://uri.paypal.com/services/disputes/read-buyer https://uri.paypal.com/services/payments/realtimepayment https://uri.paypal.com/services/disputes/update-seller https://uri.paypal.com/services/payments/payment/authcapture openid https://uri.paypal.com/services/disputes/read-seller https://uri.paypal.com/services/payments/refund https://api-m.paypal.com/v1/vault/credit-card https://api-m.paypal.com/v1/payments/.* https://uri.paypal.com/payments/payouts https://api-m.paypal.com/v1/vault/credit-card/.* https://uri.paypal.com/services/subscriptions https://uri.paypal.com/services/applications/webhooks",
//   "access_token": "A21AAFEpH4PsADK7qSS7pSRsgzfENtu-Q1ysgEDVDESseMHBYXVJYE8ovjj68elIDy8nF26AwPhfXTIeWAZHSLIsQkSYz9ifg",
//   "token_type": "Bearer",
//   "app_id": "APP-80W284485P519543T",
//   "expires_in": 31668,
//   "nonce": "2020-04-03T15:35:36ZaYZlGvEkV4yVSz8g6bAKFoGSEzuy3CQcz3ljhibkOHg"
// }
//
///////////////////////////////////////////////////////////////////////////

export const createPayPalAccessToken = async () => {
  if (!PAYPAL_CLIENT_ID || !PAYPAL_APP_SECRET) {
    console.error('PAYPAL_CLIENT_ID or PAYPAL_APP_SECRET is not set.')
    return null
  }

  try {
    const auth = Buffer.from(`${PAYPAL_CLIENT_ID}:${PAYPAL_APP_SECRET}`).toString('base64')

    const res = await fetch(`${paypalApiUrl}/v1/oauth2/token`, {
      method: 'POST',
      body: 'grant_type=client_credentials',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      }
    })

    if (!res.ok) {
      throw new Error(`PayPal token request failed (${res.status}): ${await res.text()}`)
    }

    // Could silently return undefined - normalize a missing token to null.
    const json = (await res.json()) as { access_token: string; [key: string]: unknown }
    return json.access_token ?? null
  } catch (err) {
    console.error('createPayPalAccessToken failed:', err)
    return null
  }
}
