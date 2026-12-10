///////////////////////////////////////////////////////////////////////////
//
// ⚠️ There is a an offical server SDK: @paypal/paypal-server-sdk
// https://www.npmjs.com/package/@paypal/paypal-server-sdk
// PayPal pairs this SDK with @paypal/react-paypal-js for Next.js checkout flows.
// @paypal/paypal-server-sdk is not strictly required when you only need a couple
// of REST endpoints like /v2/checkout/orders and /v2/checkout/orders/{id}/capture.
//
// That said, the official SDK ships with built-in type declarations.
// Howevever, the SDK's types won't match the raw JSON the fetches below get back.
//
/////////////////////////
//
// How To Generate Types:
//
// 1. Download the spec:
//
//   mkdir -p src/lib/paypal/spec
//   curl -o src/lib/paypal/spec/orders-v2.yaml https://developer.paypal.com/api/orders/v2/schema.yaml
//
// 2. Generate Types: openapi-typescript does one thing: it turns an OpenAPI spec into TypeScript types.
// Anything that publishes such a spec can be typed this way
//
//   npx openapi-typescript src/lib/paypal/spec/orders-v2.yaml -o src/lib/paypal/spec/orders-v2.d.ts
//
// 3. Optional: Add it as a script so you can regenerate later:
//
//   "scripts": {
//     "paypal:types": "openapi-typescript src/lib/paypal/spec/orders-v2.yaml -o src/lib/paypal/spec/orders-v2.d.ts"
//   }
//
///////////////////////////////////////////////////////////////////////////

import 'server-only'

import { CustomError, codes } from '@/utils'
import { createPayPalAccessToken, paypalApiUrl } from './utils'

import type { components } from './spec/orders-v2'

/* ======================
     PayPal Types
====================== */
// Note: In the Orders v2 YAML, the create endpoint's 200, 201 and 202 responses, and the capture endpoint's 200 and 201 responses
// all point to $ref: "#/components/schemas/order". This essentially means they share the same response type:

export type PAYPAL_ORDER = components['schemas']['order']
// export type PAYPAL_CREATE_TIME = PAYPAL_ORDER['create_time']
// export type PAYPAL_ID = PAYPAL_ORDER['id']
// export type PAYPAL_INTENT = PAYPAL_ORDER['intent']
// export type PAYPAL_LINKS = PAYPAL_ORDER['links']
// export type PAYPAL_PAYER = PAYPAL_ORDER['payer']
// export type PAYPAL_PAYMENT_SOURCE = PAYPAL_ORDER['payment_source']
// export type PAYPAL_PROCESSING_INSTRUCTION = PAYPAL_ORDER['processing_instruction']
// export type PAYPAL_PURCHASE_UNITS = PAYPAL_ORDER['purchase_units']
// export type PAYPAL_STATUS = PAYPAL_ORDER['status']
// export type PAYPAL_UPDATE_TIME = PAYPAL_ORDER['update_time']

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
    // The json will look something like this.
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

    const json = (await res.json()) as PAYPAL_ORDER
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
    // The json will look something like this.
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

    const json = (await res.json()) as PAYPAL_ORDER
    return json
  }
}
