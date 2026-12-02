'use server'

import { z } from 'zod'
import { prisma } from '@/lib/db/prisma'
import { codes, formatZodErrors, serializeData } from '@/utils'
import { getServerSession } from '@/server-utils'
import { ResponsePromise, User, UserAddress } from '@/types'

type Data = User
type UpdateUserAddressResponsePromise = ResponsePromise<Data | null>
type UpdateUserAddress = (userAddress: UserAddress) => UpdateUserAddressResponsePromise
// type UpdateUserAddressResolvedResponse = Awaited<UpdateUserAddressResponsePromise>

const UserAddressSchema = z.object({
  fullName: z.string().min(3, 'Name must be at least 3 characters'),
  streetAddress: z.string().min(3, 'Address must be at least 3 characters'),
  city: z.string().min(3, 'City must be at least 3 characters'),
  postalCode: z.string().min(3, 'Postal code must be at least 3 characters'),
  country: z.string().min(3, 'Country must be at least 3 characters')
})

/* ========================================================================

======================================================================== */

export const updateUserAddress: UpdateUserAddress = async (userAddress) => {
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

    const { data: zodData, error: zodError, success: zodSuccess } = UserAddressSchema.safeParse(userAddress)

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

    const updatedUser = await prisma.user.update({
      where: { id: session.user.id },
      data: {
        address: {
          fullName: zodData.fullName,
          streetAddress: zodData.streetAddress,
          city: zodData.city,
          postalCode: zodData.postalCode,
          country: zodData.country
        }
      }
    })

    const serializedUser = serializeData(updatedUser)

    return {
      code: codes.UPDATED,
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
