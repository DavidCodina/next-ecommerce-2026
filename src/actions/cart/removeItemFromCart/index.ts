'use server'

import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { z } from 'zod'

import { prisma } from '@/lib/db/prisma'
import { CartItemSchema, UUIDSchema } from '@/lib/validators'
import { getServerSession } from '@/server-utils'
import { codes } from '@/utils'
import { calcPrice } from '../calcPrice'

const CartItemsSchema = z.array(CartItemSchema)

/* ========================================================================

======================================================================== */

export async function removeItemFromCart(productId: string) {
  /* ======================
    productId Validation
  ====================== */

  const {
    data: validatedProductId,
    error: _productIdError,
    success: productIdSuccess
  } = UUIDSchema.safeParse(productId)

  if (productIdSuccess !== true) {
    return {
      code: codes.BAD_REQUEST,
      data: null,
      message: 'Invalid `productId`.',
      success: false
    }
  }

  try {
    // Check for cart cookie. This is created in middleware.ts
    // when the end user comes to the website.
    const cookieStore = await cookies()
    const sessionCartId = cookieStore.get('sessionCartId')?.value

    /* ======================
      sessionCartId Check
    ====================== */
    // There should always be a sessionCartId. If there's not
    // then there's likely a logical error in the codebase.

    if (!sessionCartId) {
      return {
        code: codes.BAD_REQUEST,
        data: null,
        message: 'Cart session not found.',
        success: false
      }
    }

    /* ======================
    Product Existence Check
    ====================== */
    ///////////////////////////////////////////////////////////////////////////
    //
    // ⚠️ Gotcha: Don't error out if the associated product is not found.
    // Removing an item from a cart is a cleanup operation and must
    // succeed even if the product was deleted from the catalog. Otherwise users
    // get stuck with an item they can never remove. This also saves a DB round trip.
    // The name and slug now come from the cart item itself (see below).
    //
    //   const product = await prisma.product.findFirst({
    //     where: { id: validatedProductId }
    //   })
    //
    //   if (!product) {
    //     return {
    //       code: codes.NOT_FOUND,
    //       data: null,
    //       message: 'Product not found.',
    //       success: false
    //     }
    //   }
    //
    ///////////////////////////////////////////////////////////////////////////

    /* ======================
          Query For Cart
    ====================== */
    // A cart may be associated to a user who is not logged in through
    // the sessionCartId that is assigned to them automatically.
    // However, if they are logged in then the association is then
    // managed through the userId.

    const session = await getServerSession()

    // An undefined userId is okay. Consumers can still interact with a cart as a guest.
    const userId = session?.user?.id

    ///////////////////////////////////////////////////////////////////////////
    //
    // Initially, I was doing this.
    //
    //   const cart = await prisma.cart.findFirst({
    //     where: userId ? { userId: userId } : { sessionCartId: sessionCartId }
    //   })
    //
    // However, there were a few issues with that approach:
    //
    //   - findFirst with no orderBy is nondeterministic if a user ever has multiple carts.
    //     Ideally userId is @unique, or you order explicitly.
    //
    //   - The guest branch { sessionCartId } doesn't exclude carts that have since been assigned to a user.
    //     Someone with a stale cookie could touch a cart that now belongs to an account. Add userId: null.
    //
    //   - A logged-in user whose guest cart hasn't been merged yet gets "Cart not found", because you only
    //     look at userId. Make sure your login flow merges carts, or fall back to sessionCartId.
    //
    // I think the subsequent approach is a little too defensive, but it works for now.
    //
    ///////////////////////////////////////////////////////////////////////////

    // Logged-in users: look up by userId first.
    let cart = userId
      ? await prisma.cart.findFirst({
          where: { userId },
          // Deterministic lookup: explicit `orderBy` so `findFirst` is never ambiguous if a user somehow has more than one cart.
          orderBy: { createdAt: 'desc' }
        })
      : null

    // Guests (or logged-in users whose guest cart hasn't been merged yet):
    // fall back to sessionCartId, but only match carts that are NOT owned by a user.
    // Otherwise a stale cookie could touch a cart that now belongs to an account.
    if (!cart) {
      cart = await prisma.cart.findFirst({
        where: { sessionCartId, userId: null },
        orderBy: { createdAt: 'desc' }
      })
    }

    // If there's no cart then there's no way to remove an item from a cart.
    if (!cart) {
      return {
        code: codes.NOT_FOUND,
        data: null,
        message: 'Cart not found.',
        success: false
      }
    }

    /* ======================
      Validate cart.items
    ====================== */
    // Defensive check: `cart.items` is a JSON column, so its shape isn't guaranteed at runtime.
    // Validate it before touching it so bad data fails loudly instead of throwing
    // a confusing error from `.find()` or `qty -= 1`. That said, if this happens
    // it means there's a logical error somewhere in the codebase rather than
    // a user error.

    const {
      data: validatedCartItems,
      error: _cartItemsError,
      success: cartItemsSuccess
    } = CartItemsSchema.safeParse(cart.items)

    if (cartItemsSuccess === false) {
      return {
        code: codes.INTERNAL_SERVER_ERROR,
        data: null,
        message: 'Invalid cart.items shape.',
        success: false
      }
    }

    /* ======================
          Item Check
    ====================== */
    // Given some cart, search the cart for the item (i.e., product) that we want to remove.

    const existingItem = validatedCartItems.find((x) => {
      return x.productId === validatedProductId
    })

    ///////////////////////////////////////////////////////////////////////////
    //
    // ⚠️ Gotcha: If the item is already gone, the cart is already in the state the user wanted.
    // Generally, this means one should return a success response, rather than an error:
    //
    //   if (!existingItem) {
    //     return {
    //       code: codes.NOT_FOUND,
    //       data: null,
    //       message: 'Cart item not found in cart.',
    //       success: false
    //     }
    //   }
    //
    //  Only return an error if you have a good reason to prefer strict semantics.
    //
    ///////////////////////////////////////////////////////////////////////////

    if (!existingItem) {
      return {
        code: codes.OK,
        data: null,
        message: 'The item to be removed was not in the cart at the time of the request.',
        success: true
      }
    }

    /* ======================
    Remove Item / Reduce Quantity
    ====================== */
    ///////////////////////////////////////////////////////////////////////////
    //
    // Initially, I was doing this:
    //
    // If there is a quantity of only one 1 for that item, then remove the item entirely from the cart.
    // If existingItem.qty is greater than 1, then reduce the quantity by 1.
    //
    //   if (existingItem.qty === 1) {
    //     cart.items = cart.items.filter((x) => x.productId !== existingItem.productId)
    //   } else {
    //     existingItem.qty -= 1
    //   }
    //
    // However, it's better to build a new array, rather than mutating the original cart.items,
    // or even validatedCartItems.
    //
    ///////////////////////////////////////////////////////////////////////////

    const newCartItems =
      existingItem.qty <= 1
        ? // If there's one or less of the item then filter the item out entirely.
          validatedCartItems.filter((x) => x.productId !== validatedProductId)
        : // Otherwise, decrease qty by 1 on the matching item.
          validatedCartItems.map((x) => {
            return x.productId === validatedProductId ? { ...x, qty: x.qty - 1 } : x
          })

    /* ======================
    Update cart.items in DB
    ====================== */
    ///////////////////////////////////////////////////////////////////////////
    //
    // Previously, I was doing this:
    //
    //   await prisma.cart.update({
    //     where: { id: cart.id },
    //     data: {
    //       items: newCartItems,
    //       ...calcPrice(newCartItems)
    //     }
    //   })
    //
    // It's better to use optimistic concurrency control.
    //
    ///////////////////////////////////////////////////////////////////////////

    // Optimistic concurrency control. This is a read-modify-write on a JSON column,
    // so two simultaneous requests could both read the same qty and overwrite each other.
    // Only update if the cart hasn't changed since we read it (requires `@updatedAt`
    // on the Cart model). `updateMany` is used because `update` can't filter on
    // non-unique fields in `where`.

    const { count } = await prisma.cart.updateMany({
      where: {
        id: cart.id,
        updatedAt: cart.updatedAt
      },
      data: {
        items: newCartItems,
        ...calcPrice(newCartItems)
      }
    })

    // If nothing was updated, the cart changed underneath us. Tell the client
    // to retry/refresh rather than silently clobbering newer data.
    // (If `codes.CONFLICT` doesn't exist in your `codes` util, add it, e.g. 409.)
    if (count === 0) {
      return {
        code: codes.CONFLICT,
        data: null,
        message: 'Your cart was updated. Please try again.',
        success: false
      }
    }

    // ! As with addItemToCart, I don't want to be doing this...
    // Revalidate where cart contents are actually shown (cart page, header badge via
    // layout) in addition to the product page. Slug comes from the cart item now
    // that the product query is gone.

    revalidatePath('/cart')
    revalidatePath(`/product/${existingItem.slug}`)

    return {
      code: codes.OK,
      data: null, //# Or return the cart? Make sure to use serializeData()
      message: `One ${existingItem.name} was removed from the cart.`,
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

export type RemoveItemFromCartResponse = ReturnType<typeof removeItemFromCart>
export type RemoveItemFromCartResolvedResponse = Awaited<RemoveItemFromCartResponse>
export type RemoveItemFromCartResolvedResponseData = RemoveItemFromCartResolvedResponse['data']
