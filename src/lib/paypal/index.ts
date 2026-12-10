///////////////////////////////////////////////////////////////////////////
//
// ⚠️ There is a an offical server SDK: @paypal/paypal-server-sdk
// https://www.npmjs.com/package/@paypal/paypal-server-sdk
// PayPal pairs this SDK with @paypal/react-paypal-js for Next.js checkout flows.
// @paypal/paypal-server-sdk is not strictly required when you only need a couple
// of REST endpoints like /v2/checkout/orders and /v2/checkout/orders/{id}/capture.
//
// That said, the official SDK ships with built-in type declarations.
// It may be better to use the official SDK.
//
///////////////////////////////////////////////////////////////////////////

import 'server-only'

import { CustomError, codes } from '@/utils'
import { createPayPalAccessToken, paypalApiUrl } from './utils'
import type { PayPalOrder } from './types'

/* ======================
     PayPal Types
====================== */

/* ========================================================================

======================================================================== */
// https://developer.paypal.com/api/rest/authentication

export const paypal = {
  /* ======================

  ====================== */
  // https://developer.paypal.com/api/orders/v2
  // https://developer.paypal.com/sdk/orders/v2/orders-create
  // Go here to see dash board results: https://developer.paypal.com/dashboard/api-calls/sandbox

  createOrder: async function createOrder(price: string) {
    const accessToken = await createPayPalAccessToken()

    if (!accessToken) {
      // Internally, createPayPalAccessToken() will console.error()
      throw new CustomError({
        code: codes.INTERNAL_SERVER_ERROR,
        message: 'Unable to generate PayPal access token.'
      })
    }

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
              // ⚠️ PayPal's schema defines amount.value as a string. Originally, price was type number.
              // PayPal often tolerates that, but it should be a string.
              // https://developer.paypal.com/sdk/orders/v2/orders-create#request-body.applicationjson.purchase_units.amount.value

              value: price
            }
          }
        ]
      })
    })

    if (!res.ok) {
      // # Why are we doing this?

      const resText = await res.text()
      throw new CustomError({
        code: codes.INTERNAL_SERVER_ERROR,
        message: typeof resText === 'string' ? resText : 'Unable to create PayPal order.'
      })
    }

    ///////////////////////////////////////////////////////////////////////////
    //
    // The json will look something like this. It would be nice if we had some
    // kind of official PayPal type here.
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

    const json = (await res.json()) as PayPalOrder
    return json
  },

  /* ======================

  ====================== */
  // https://developer.paypal.com/api/orders/v2/orders-capture

  capturePayment: async function capturePayment(orderId: string) {
    const accessToken = await createPayPalAccessToken()

    if (!accessToken) {
      // Internally, createPayPalAccessToken() will console.error()
      throw new CustomError({
        code: codes.INTERNAL_SERVER_ERROR,
        message: 'Unable to generate PayPal access token.'
      })
    }

    const url = `${paypalApiUrl}/v2/checkout/orders/${orderId}/capture`

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`
      }
    })

    if (!res.ok) {
      const resText = await res.text() // # Why are we doing this?
      throw new CustomError({
        code: codes.INTERNAL_SERVER_ERROR,
        message: typeof resText === 'string' ? resText : 'Unable to capture PayPal payment.'
      })
    }

    ///////////////////////////////////////////////////////////////////////////
    //
    // The json will look something like this. It would be nice if we had some
    // kind of official PayPal type here.
    //
    //   {
    //     id: '3NR29253YS715394K',
    //     status: 'COMPLETED',
    //     payment_source: { paypal: [Object] },
    //     purchase_units: [ [Object] ],
    //     payer: {
    //       name: [Object],
    //       email_address: 'joe@example.com',
    //       payer_id: 'Q8KL5RFQZQ5PC',
    //       address: [Object]
    //     },
    //     links: [ [Object] ]
    //   }
    //
    ///////////////////////////////////////////////////////////////////////////

    const json = (await res.json()) as PayPalOrder
    return json
  }
}
