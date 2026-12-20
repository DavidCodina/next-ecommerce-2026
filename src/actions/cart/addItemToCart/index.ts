'use server'

import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { z } from 'zod'
import { prisma } from '@/lib/db/prisma'

import { codes, formatZodErrors } from '@/utils'
import { getServerSession } from '@/server-utils'
import { calcPrice } from '../calcPrice'
import { CartItemSchema, CurrencySchema } from '@/lib/validators'

import type { CartItem } from '@/types'

const CreateCartSchema = z.object({
  items: z.array(CartItemSchema),
  itemsPrice: CurrencySchema,
  totalPrice: CurrencySchema,
  shippingPrice: CurrencySchema,
  taxPrice: CurrencySchema,
  sessionCartId: z.string().min(1, 'Session cart id is required'),
  userId: z.string().optional().nullable()
})

/* ========================================================================

======================================================================== */
// https://www.udemy.com/course/nextjs-ecommerce-course/learn/lecture/47560471#overview

// ! What about abandoned carts?
// ! When does the sessionCartId cookie expire, and when/how does the
// ! actual DB entry remove itself?

export async function addItemToCart(input: CartItem) {
  try {
    // Check for cart cookie. This is created in proxy.ts when the end user comes to the website.
    const cookieStore = await cookies()
    const sessionCartIdCookie = cookieStore.get('sessionCartId')
    const sessionCartId = sessionCartIdCookie?.value

    if (!sessionCartId) {
      return {
        code: codes.BAD_REQUEST,
        data: null,
        message: 'Cart session not found.',
        success: false
      }
    }

    const { data: validatedCartItem, error: cartItemError, success: cartItemSuccess } = CartItemSchema.safeParse(input)

    if (cartItemSuccess === false) {
      const formattedZodErrors = formatZodErrors(cartItemError)

      return {
        code: codes.BAD_REQUEST,
        data: null,
        errors: formattedZodErrors,
        message: 'Invalid cart item.',
        success: false
      }
    }

    // Find the product in database.
    const product = await prisma.product.findFirst({
      where: { id: validatedCartItem.productId }
    })

    if (!product) {
      return {
        code: codes.NOT_FOUND,
        data: null,
        message: 'Product not found.',
        success: false
      }
    }

    const session = await getServerSession()

    // undefined is okay. We can still interact with a cart as a guest.
    const userId = session?.user.id

    // Get the cart by the userId. If there's no userId, then get the cart by sessionCartId.
    // Note: it's still possible to have a null cart.
    const cart = await prisma.cart.findFirst({
      where: userId ? { userId: userId } : { sessionCartId: sessionCartId }
    })

    /* ======================
        If no cart yet...
    ====================== */

    if (!cart) {
      const {
        data: validatedCart,
        error: createCartError,
        success: creatCartSuccess
      } = CreateCartSchema.safeParse({
        // id is auto-generated.
        sessionCartId: sessionCartId,
        items: [validatedCartItem],
        userId: userId, // This may be undefined, but that's okay.
        // createdAt is auto-generated.

        // calcPrice() returns itemsPrice, shippingPrice, taxPrice, totalPrice.
        // However, if it returned something incompatible with the insertCartSchema,
        // Zod would throw an error.
        ...calcPrice([validatedCartItem])
      })

      if (creatCartSuccess === false) {
        const formattedZodErrors = formatZodErrors(createCartError)

        return {
          code: codes.BAD_REQUEST,
          data: null,
          errors: formattedZodErrors,
          message: 'Unable to create new cart.',
          success: false
        }
      }

      // Add to database
      await prisma.cart.create({
        data: validatedCart
      })

      // ! Don't do this. We shouldn't need to do this!
      // Why revalidatePath()? So the call to getMyCart() will rerun in the product details page.
      // This is necessary for the AddToCartButton to reflect the correct quantity.
      revalidatePath(`/product/${product.slug}`)

      return {
        code: codes.OK,
        data: null, //# Or return the cart? Make sure to use serializeData()
        success: true,
        message: `${product.name} added to cart.`
      }
    }

    /* ======================
    If cart already exists...
    ====================== */

    // Check if item is already in cart.
    const existingItem = cart.items.find((x) => x.productId === validatedCartItem.productId)

    if (existingItem) {
      // Check stock
      // ⚠️ Note: This still doesn't ensure that the stock will be sufficient at the time of checkout.
      if (product.stock < existingItem.qty + 1) {
        return {
          code: codes.STOCK_ERROR_FOUND,
          data: null,
          message: 'Insufficient stock.',
          success: false
        }
      }

      // This works because existingItem is a reference type that is
      // still pointing to the item inside of the cart.items array.
      existingItem.qty += 1
    }

    // If the item does not exist in cart yet...
    else {
      // Check stock
      if (product.stock < 1) {
        return {
          code: codes.STOCK_ERROR_FOUND,
          data: null,
          message: 'Insufficient stock.',
          success: false
        }
      }

      // Add item to the cart.items
      cart.items.push(validatedCartItem)
    }

    await prisma.cart.update({
      where: { id: cart.id },
      data: {
        items: cart.items,
        ...calcPrice(cart.items)
      }
    })

    // ! Possibly remove this.
    // ! Why revalidatePath()? So the call to getMyCart() will rerun in the product details page.
    // ! This is necessary for the AddToCartButton to reflect the correct quantity.
    revalidatePath(`/product/${product.slug}`)

    return {
      code: codes.OK,
      data: null,
      message: `${product.name} ${existingItem ? 'updated in' : 'added to'} cart.`,
      success: true
    }
  } catch (_err) {
    return {
      code: codes.INTERNAL_SERVER_ERROR,
      data: null,
      success: false,
      message: 'Server error.'
    }
  }
}

export type AddItemToCartResponse = ReturnType<typeof addItemToCart>
export type AddItemToCartResolvedResponse = Awaited<AddItemToCartResponse>
export type AddItemToCartResolvedResponseData = AddItemToCartResolvedResponse['data']
