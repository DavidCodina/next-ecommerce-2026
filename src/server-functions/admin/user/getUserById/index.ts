'use server'

import { prisma } from '@/lib/db/prisma'
import { codes, serializeData } from '@/utils'
import { getServerSession } from '@/server-utils'
import { ResponsePromise, User } from '@/types'

type Data = User
type GetUserByIdResponsePromise = ResponsePromise<Data | null>
type GetUserById = (userId: string) => GetUserByIdResponsePromise
// type GetUserByIdResolvedResponse = Awaited<GetUserByIdResponsePromise>

/* ======================
      isAddressorNil()
====================== */

// export function isAddressorNil(value: unknown): value is ShippingAddress | null | undefined {
//   if (!value) return true

//   // Ensure it's a non-null object before checking properties
//   if (typeof value !== 'object' || value === null) {
//     return false
//   }

//   const v = value as Record<string, unknown>

//   // Check required string fields and optional lat/lng number fields
//   return (
//     typeof v.fullName === 'string' &&
//     typeof v.streetAddress === 'string' &&
//     typeof v.city === 'string' &&
//     typeof v.postalCode === 'string' &&
//     typeof v.country === 'string' &&
//     (v.lat === undefined || typeof v.lat === 'number') &&
//     (v.lng === undefined || typeof v.lng === 'number')
//   )
// }

/* ========================================================================

======================================================================== */

export const getUserById: GetUserById = async (userId) => {
  try {
    /* ======================
            Auth
    ====================== */

    const session = await getServerSession()

    if (!session) {
      return {
        code: codes.UNAUTHORIZED,
        data: null,
        message: 'User must be authenticated.',
        success: false
      }
    }

    const isAdmin = session.user.role === 'ADMIN'
    if (!isAdmin) {
      return {
        code: codes.FORBIDDEN,
        data: null,
        message: 'User must be an admin.',
        success: false
      }
    }

    /* ======================

    ====================== */

    const user = await prisma.user.findFirst({
      where: { id: userId }
    })

    if (!user) {
      return {
        code: codes.NOT_FOUND,
        data: null,
        message: 'Resource not found.',
        success: false
      }
    }

    ///////////////////////////////////////////////////////////////////////////
    //
    // It's a big pain that the Prisma address is defined as:
    //
    //   address Json?   @db.Json
    //
    // But the actual address is of type ShippingAddress.
    // There is literally no way in Prisma to tell the prisma.client generator itself
    // that a specific Json column in Postgres contains a specific TypeScript type.
    //
    // One fix for this is to use a type guard function here:
    //
    //   const address = user.address
    //   if (!isAddressorNil(address)) {
    //     return {
    //       code: codes.BAD_REQUEST,
    //       data: null,
    //       message: 'The address was invalid',
    //       success: false
    //     }
    //   }
    //
    //   const serializedUser = serializeData({ ...user, address })
    //
    // But that's a little too heavy handed for a GET request.
    // Another approach is to assert the actual type on serializedData()
    //
    //   const serializedUser = serializeData(user as User)
    //
    // But the most idiomatic solution is to actually assert the type in
    // src/lib/db/prisma.ts
    //
    //   address: {
    //     compute(user) {
    //       return user.address as ShippingAddress | null
    //     }
    //   },
    //
    ///////////////////////////////////////////////////////////////////////////

    const serializedUser = serializeData(user)

    return {
      code: codes.OK,
      data: serializedUser,
      message: 'success',
      success: true
    }
  } catch (_err) {
    return {
      code: codes.INTERNAL_SERVER_ERROR,
      data: null,
      message: 'Internal Server Error.',
      success: false
    }
  }
}
