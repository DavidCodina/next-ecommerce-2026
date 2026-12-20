// ❌ 'use server'
import 'server-only'

import { cookies } from 'next/headers'
import { prisma } from '@/lib/db/prisma'

import { getServerSession } from '@/server-utils'
import { codes, serializeData } from '@/utils'

/* ========================================================================

======================================================================== */
///////////////////////////////////////////////////////////////////////////
//
// Used only by server-side components or  server actions:
//
//   - ProductDetailsPage  product/[slug] page.
//   - createOrder() server action.
//   - PageCart (server side)
//   - PlaceOrderPage
//   - ShippingAddressPage
//
// Consequently the 'use server' directive is unnecessary.
//
// This works in conjunction with logic in src/lib/auth.ts --> after hook as well as proxy.ts
//
///////////////////////////////////////////////////////////////////////////

export const getMyCart = async () => {
  try {
    const session = await getServerSession()
    // An undefined userId is okay. Consumers can still interact with a cart as a guest.
    const userId = session?.user?.id

    /* ======================
    Get Cart via userId or sessionCartId 
    ====================== */
    // If the person is authenticated, get cart by userId.

    let cart = userId
      ? await prisma.cart.findFirst({
          where: { userId },
          orderBy: { createdAt: 'desc' }
        })
      : null

    // If we still don't have a cart (a guest, or a logged-in user whose guest
    // cart hasn't been merged yet), look it up through the sessionCartId cookie.
    if (!cart) {
      const cookieStore = await cookies()
      const sessionCartId = cookieStore.get('sessionCartId')?.value

      if (!sessionCartId) {
        return {
          code: codes.BAD_REQUEST,
          data: null,
          message: 'Cart session not found.',
          success: false
        }
      }

      ///////////////////////////////////////////////////////////////////////////
      //
      // Why `userId: null`? Without it, the fallback can return a cart that belongs to an account.
      // This is more likely than it sounds. After someone logs in and their guest cart is assigned
      // to their userId, the sessionCartId cookie still points at that cart. If they log out, the
      // now-logged-out visitor's cookie matches the account's cart, and getMyCart hands it back.
      // Anyone who later uses the same browser sees the cart. Whether this can happen depends on
      // what your auth after hook and proxy.ts do with the cookie and the sessionCartId field on
      // login and logout. If either regenerates the cookie or clears it from the cart, you're safe.
      // But it's cheap to guard against here.
      //
      ///////////////////////////////////////////////////////////////////////////

      cart = await prisma.cart.findFirst({
        where: { sessionCartId, userId: null },
        orderBy: { createdAt: 'desc' }
      })
    }

    if (!cart) {
      return {
        code: codes.NOT_FOUND,
        data: null,
        message: 'Cart not found.',
        success: false
      }
    }

    /* ======================
    Sanitization and Serialization
    ====================== */

    // Strip `sessionCartId` before returning. That value is the secret that
    // identifies a guest cart, and it lives in a cookie. Returning it in the action
    // result exposes it to client-side JS, which defeats the point of an httpOnly cookie.
    const { sessionCartId: _sessionCartId, ...safeCart } = cart

    const serializedCart = serializeData(safeCart)

    /* ======================
            Response
    ====================== */

    return {
      code: codes.OK,
      data: serializedCart,
      message: 'Success.',
      success: true
    }
  } catch (_err) {
    // In practice, this should never happen.
    return {
      code: codes.INTERNAL_SERVER_ERROR,
      data: null,
      success: false,
      message: 'Server error.'
    }
  }
}

export type GetMyCartResponse = ReturnType<typeof getMyCart>
export type GetMyCartResolvedResponse = Awaited<GetMyCartResponse>
export type GetMyCartResolvedResponseData = GetMyCartResolvedResponse['data']
