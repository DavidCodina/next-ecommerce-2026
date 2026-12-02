'use server'

import { z } from 'zod'
import { prisma } from '@/lib/db/prisma'
import { codes, formatZodErrors, serializeData } from '@/utils'
import { getServerSession } from '@/server-utils'
import { ResponsePromise, User } from '@/types'
import { PAYMENT_METHODS } from '@/lib/constants'

type Data = User
type UpdateUserPaymentMethodResponsePromise = ResponsePromise<Data | null>
type UpdateUserPaymentMethod = (paymentMethod: string) => UpdateUserPaymentMethodResponsePromise
// type UpdateUserPaymentMethodResolvedResponse = Awaited<UpdateUserPaymentMethodResponsePromise>

const PaymentMethodSchema = z.object({
  paymentMethod: z
    .string()
    .min(1, 'Payment method required.')
    .refine((value) => PAYMENT_METHODS.includes(value), {
      message: 'Invalid payment method.'
    })
})

/* ========================================================================

======================================================================== */

export const updateUserPaymentMethod: UpdateUserPaymentMethod = async (paymentMethod) => {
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

    const { data: zodData, error: zodError, success: zodSuccess } = PaymentMethodSchema.safeParse({ paymentMethod })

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
      where: { id: session.user?.id },
      data: { paymentMethod: zodData.paymentMethod }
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
