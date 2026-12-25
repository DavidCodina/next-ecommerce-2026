'use server'

import { z } from 'zod'

import { prisma } from '@/lib/db/prisma'
import { codes, formatZodErrors, serializeData } from '@/utils'
import { getServerSession } from '@/server-utils'
import { PAYMENT_METHODS } from '@/lib/constants'

const UserAddressSchema = z.object({
  fullName: z.string().min(3, 'Name must be at least 3 characters'),
  streetAddress: z.string().min(3, 'Address must be at least 3 characters'),
  city: z.string().min(3, 'City must be at least 3 characters'),
  postalCode: z.string().min(3, 'Postal code must be at least 3 characters'),
  country: z.string().min(3, 'Country must be at least 3 characters')
})

const PaymentMethodSchema = z
  .string()
  .min(1, 'Payment method required.')
  .refine((value) => PAYMENT_METHODS.includes(value), {
    message: 'Invalid payment method.'
  })

const UserCheckoutSchema = z.object({
  address: UserAddressSchema,
  paymentMethod: PaymentMethodSchema
})

export type UpdateUserCheckoutInput = z.input<typeof UserCheckoutSchema>

/* ========================================================================

======================================================================== */

export const updateUserCheckout = async (input: UpdateUserCheckoutInput) => {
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

    const { data: zodData, error: zodError, success: zodSuccess } = UserCheckoutSchema.safeParse(input)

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
          fullName: zodData.address.fullName,
          streetAddress: zodData.address.streetAddress,
          city: zodData.address.city,
          postalCode: zodData.address.postalCode,
          country: zodData.address.country
        },
        paymentMethod: zodData.paymentMethod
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

export type UpdateUserCheckoutResponse = ReturnType<typeof updateUserCheckout>
export type UpdateUserCheckoutResolvedResponse = Awaited<UpdateUserCheckoutResponse>
export type UpdateUserCheckoutData = UpdateUserCheckoutResolvedResponse['data']
