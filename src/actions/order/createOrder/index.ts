'use server'

// ❌ import { isRedirectError } from 'next/dist/client/components/redirect'
import { unstable_rethrow } from 'next/navigation'
import { z } from 'zod'

import { prisma } from '@/lib/db/prisma'
import { codes, formatZodErrors, serializeData } from '@/utils'
import { getServerSession } from '@/server-utils'
import { PAYMENT_METHODS } from '@/lib/constants'
import { getMyCart } from '@/server-functions'
import { CurrencySchema } from '@/lib/validators'

import type { PaymentStatus } from '@/types'

const ShippingAddressSchema = z.object({
  fullName: z.string().min(3, 'Name must be at least 3 characters'),
  streetAddress: z.string().min(3, 'Address must be at least 3 characters'),
  city: z.string().min(3, 'City must be at least 3 characters'),
  postalCode: z.string().min(3, 'Postal code must be at least 3 characters'),
  country: z.string().min(3, 'Country must be at least 3 characters'),
  lat: z.number().optional(),
  lng: z.number().optional()
})

const CreateOrderSchema = z.object({
  userId: z.string().min(1, 'User is required'),
  itemsPrice: CurrencySchema,
  shippingPrice: CurrencySchema,
  taxPrice: CurrencySchema,
  totalPrice: CurrencySchema,
  paymentMethod: z.string().refine((data) => PAYMENT_METHODS.includes(data), {
    message: 'Invalid payment method'
  }),
  shippingAddress: ShippingAddressSchema
})

/* ========================================================================

======================================================================== */
// # Test this by manually deleting paymentMethod, address, etc.
// # after navigating to '/create-order'

// Called by CreateOrderButton.
export const createOrder = async () => {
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

    const userId = session?.user.id
    const userAddress = session?.user.address
    const userPaymentMethod = session?.user.paymentMethod

    // # This could actually validate against ShippingAddressSchema
    if (!userAddress) {
      return {
        code: codes.BAD_REQUEST,
        data: null,
        message: 'Missing shipping address.',
        success: false,
        // ^ I don't love the redirectTo because it goes against
        // ^ my general convention, but it works for now.
        redirectTo: '/shipping-address'
      }
    }

    if (!userPaymentMethod) {
      return {
        code: codes.BAD_REQUEST,
        data: null,
        message: 'Missing payment method.',
        success: false,
        redirectTo: '/payment-method'
      }
    }

    const { data: cart } = await getMyCart()

    if (!cart || cart.items.length === 0) {
      return {
        code: codes.BAD_REQUEST,
        data: null,
        message: 'The cart is empty',
        success: false,
        redirectTo: '/cart'
      }
    }

    /* ======================
            Validation
    ====================== */

    const paymentStatus: PaymentStatus = {
      // createPayPalOrder server action later updates this to paypalOrder.id || '',
      // then in approvePayPalOrder it updates it to captureData.id

      // Stripe webhook updates it to: paymentId (i.e., paymentIntentId ?? session.id)
      id: '',
      status: 'CREATED',
      emailAddress: session.user.email ?? '',
      pricePaid: '0.00',
      paidAt: ''
    }

    const {
      data: zodData,
      error: zodError,
      success: zodSuccess
    } = CreateOrderSchema.safeParse({
      userId: userId,
      shippingAddress: userAddress,
      paymentMethod: userPaymentMethod,
      itemsPrice: cart.itemsPrice,
      shippingPrice: cart.shippingPrice,
      taxPrice: cart.taxPrice,
      totalPrice: cart.totalPrice
    })

    if (zodSuccess === false) {
      const formattedZodErrors = formatZodErrors(zodError)

      return {
        code: codes.BAD_REQUEST,
        data: null,
        errors: formattedZodErrors,
        message: 'Invalid data.',
        success: false
      }
    }

    /* ======================
        Database Transaction
    ====================== */
    ///////////////////////////////////////////////////////////////////////////
    //
    // prisma.$transaction() runs several database operations as ONE atomic unit:
    // either every operation succeeds and is saved (committed), or something
    // fails and NONE of them are saved (rolled back).
    //
    // WHY WE NEED IT
    // --------------
    // Placing an order requires three separate writes:
    //
    //   1. Create the Order row
    //   2. Create an OrderItem row for each item in the cart
    //   3. Clear the user's cart
    //
    // Without a transaction, each write is committed on its own, so a failure
    // part-way through leaves the database in a broken, inconsistent state:
    //
    //   - Order created, but the server crashes before the items are created
    //     -> an empty order that the customer was never properly charged for
    //   - Order + items created, but clearing the cart fails
    //     -> the customer still sees a full cart and may order twice
    //
    // With a transaction, any failure undoes everything, so the database is
    // always either "before" (no order, cart intact) or "after" (complete order,
    // cart cleared). It's never in-between. That all-or-nothing guarantee is
    // called ATOMICITY (the "A" in ACID).
    //
    // HOW IT WORKS
    // ------------
    // This is the "interactive transaction" form: we pass an async callback.
    //
    //   1. Prisma opens a transaction (BEGIN) on a single database connection.
    //   2. It calls our callback and hands us `tx`, a special Prisma client
    //      bound to that transaction.
    //   3. Every query made through `tx` is part of the transaction. Changes are
    //      visible to later queries inside the transaction (e.g. we use
    //      `createdOrder.id` right after creating the order), but are NOT
    //      visible to other connections until the transaction commits.
    //   4. If the callback finishes normally, Prisma commits (COMMIT) and all
    //      changes are saved at once. The callback's return value becomes the
    //      return value of $transaction (here: the new order's id).
    //   5. If the callback throws, Prisma rolls back (ROLLBACK), every change
    //      is discarded, and the error is re-thrown, which lands in our
    //      outer catch block.
    //
    // IMPORTANT RULES
    // ---------------
    // - Use `tx`, NOT `prisma`, for queries that must be part of the
    //   transaction. A query made with `prisma` inside the callback runs on a
    //   different connection and would NOT be rolled back.
    // - Keep the callback fast. Transactions hold a database connection and
    //   locks while open, and Prisma times out interactive transactions
    //   (5 seconds by default). Do slow work (network calls, emails, payment
    //   APIs) outside of it.
    //
    // Docs: https://www.prisma.io/docs/orm/prisma-client/queries/transactions
    //
    ///////////////////////////////////////////////////////////////////////////

    const order = await prisma.$transaction(async (tx) => {
      // Create order
      const createdOrder = await tx.order.create({
        data: {
          ...zodData,
          paymentStatus
        }
      })

      // Brad Traversy did this, but we can use createMany() instead.
      // for (const item of cart.items) {
      //   await tx.orderItem.create({
      //     data: { ...item, price: item.price, orderId: createdOrder.id }
      //   })
      // }

      // Create all order items in a single query
      await tx.orderItem.createMany({
        data: cart.items.map((item) => ({
          ...item,
          orderId: createdOrder.id
        }))
      })

      // Clear cart
      await tx.cart.update({
        where: { id: cart.id },
        data: {
          items: [],
          totalPrice: 0,
          taxPrice: 0,
          shippingPrice: 0,
          itemsPrice: 0
        }
      })

      return createdOrder
    })

    // ⚠️ Dead Code: if (!order || !order.id) { ... }
    // If the transaction fails, $transaction throws rather than returning a falsy value,
    // so you’d land in the catch block instead. It’s harmless, but that branch will never run.
    if (!order || !order.id) {
      return {
        code: codes.INTERNAL_SERVER_ERROR,
        data: null,
        message: 'Transaction failed.',
        success: false
      }
    }

    const serializedOrder = serializeData(order)

    return {
      code: codes.CREATED,
      data: serializedOrder,
      message: 'Order created.',
      success: true,
      redirectTo: `/order/${order.id}`
    }
  } catch (err) {
    ///////////////////////////////////////////////////////////////////////////
    //
    // Don't Do This:
    //
    //   ❌ if (isRedirectError(err)) throw err
    //
    // unstable_rethrow(err) replaces that check. It rethrows the
    // error if it’s a Next.js internal error so the framework can handle it,
    // and otherwise does nothing.
    //
    // See here: https://nextjs.org/docs/app/api-reference/functions/unstable_rethrow
    //
    ///////////////////////////////////////////////////////////////////////////

    unstable_rethrow(err)

    return {
      code: codes.INTERNAL_SERVER_ERROR,
      data: null,
      message: 'Internal Server Error.',
      success: false
    }
  }
}

export type CreateOrderResponse = ReturnType<typeof createOrder>
export type CreateOrderResolvedResponse = Awaited<CreateOrderResponse>
export type CreateOrderResolvedResponseData = CreateOrderResolvedResponse['data']
