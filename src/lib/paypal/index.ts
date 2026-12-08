const paypalApiUrl = process.env.PAYPAL_API_URL || 'https://api-m.sandbox.paypal.com'

/* ========================================================================

======================================================================== */
// https://developer.paypal.com/api/rest/authentication

export const generateAccessToken = async () => {
  const { PAYPAL_CLIENT_ID, PAYPAL_APP_SECRET } = process.env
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
    const resText = await res.text()
    const errorMessage = typeof resText === 'string' ? resText : 'Unable to generate PayPal access token.'
    throw new Error(errorMessage)
  }

  ///////////////////////////////////////////////////////////////////////////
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

  const json = (await res.json()) as { access_token: string; [key: string]: unknown }
  return json.access_token
}

/* ========================================================================

======================================================================== */

export const paypal = {
  /* ======================

  ====================== */
  // https://developer.paypal.com/api/orders/v2
  // Go here to see dashboard results: https://developer.paypal.com/dashboard/api-calls/sandbox

  createOrder: async function createOrder(price: number) {
    const accessToken = await generateAccessToken()
    const url = `${paypalApiUrl}/v2/checkout/orders`

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`
      },
      body: JSON.stringify({
        intent: 'CAPTURE',
        purchase_units: [
          {
            amount: {
              currency_code: 'USD',
              value: price
            }
          }
        ]
      })
    })

    if (!res.ok) {
      const resText = await res.text()
      const errorMessage = typeof resText === 'string' ? resText : 'Unable to create PayPal order.'
      throw new Error(errorMessage)
    }

    ///////////////////////////////////////////////////////////////////////////
    //
    // Sample Response:
    //
    // {
    //   id: '3CV76450RN084984Y',
    //   status: 'CREATED',
    //   links: [
    //     {
    //       href: 'https://api.sandbox.paypal.com/v2/checkout/orders/3CV76450RN084984Y',
    //       rel: 'self',
    //       method: 'GET'
    //     },
    //     {
    //       href: 'https://www.sandbox.paypal.com/checkoutnow?token=3CV76450RN084984Y',
    //       rel: 'approve',
    //       method: 'GET'
    //     },
    //     {
    //       href: 'https://api.sandbox.paypal.com/v2/checkout/orders/3CV76450RN084984Y',
    //       rel: 'update',
    //       method: 'PATCH'
    //     },
    //     {
    //       href: 'https://api.sandbox.paypal.com/v2/checkout/orders/3CV76450RN084984Y/capture',
    //       rel: 'capture',
    //       method: 'POST'
    //     }
    //   ]
    // }
    //
    ///////////////////////////////////////////////////////////////////////////

    const json = (await res.json()) as { id: string; status: string; [key: string]: unknown }
    return json
  },

  /* ======================

  ====================== */
  // https://developer.paypal.com/api/orders/v2/orders-capture

  capturePayment: async function capturePayment(orderId: string) {
    const accessToken = await generateAccessToken()
    const url = `${paypalApiUrl}/v2/checkout/orders/${orderId}/capture`

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`
      }
    })

    if (!res.ok) {
      const resText = await res.text()
      const errorMessage = typeof resText === 'string' ? resText : 'Unable to create PayPal order.'
      throw new Error(errorMessage)
    }

    const json = await res.json()
    return json
  }
}
