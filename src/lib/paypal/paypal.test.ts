/**
 * @jest-environment node
 */
import { paypal } from './'
import { createPayPalAccessToken } from './utils'

/* ======================

====================== */
// Test to generate access token from paypal

test('generates token from paypal', async () => {
  const tokenResponse = await createPayPalAccessToken()
  // console.log(tokenResponse) // => A21AAJh9XmYkYGJm-n7aH7VYXAUO7Y3xkE3fcJ2-xUK_E18MngbkRsuOcjGHDYICmExFPwgbX3a003L7yCowL8xxNOC6_4J7w
  // expect(typeof tokenResponse).toBe('string')

  // Do this instead of the above expect. Why? The above approach is a runtime assertion,
  // and TypeScript doesn't treat Jest's expect as a type guard.
  if (tokenResponse === null) {
    throw new Error('createPayPalAccessToken returned null')
  }

  // 'tokenResponse' is possibly 'null'.ts(18047)
  expect(tokenResponse.length).toBeGreaterThan(0)
})

/* ======================

====================== */
// Test to create a paypal order
// Go here to see dashboard results: https://developer.paypal.com/dashboard/api-calls/sandbox

test('creates a paypal order', async () => {
  // const token = await generateAccessToken()
  const price = '10.00'

  const res = (await paypal.createOrder(price)) as { id: string; status: string }

  // console.log('Response from paypal.createOrder(price)')
  // console.log(res)

  expect(res).toHaveProperty('id')
  expect(res).toHaveProperty('status')
  expect(res?.status).toBe('CREATED')
})

/* ======================

====================== */
// Test to capture payment with mock order

test('simulate capturing a payment from an order', async () => {
  const orderId = '100'

  const mockCapturePayment = jest.spyOn(paypal, 'capturePayment').mockResolvedValue({
    status: 'COMPLETED'
  } as any)

  const captureResponse = await paypal.capturePayment(orderId)
  expect(captureResponse).toHaveProperty('status', 'COMPLETED')

  mockCapturePayment.mockRestore()
})
