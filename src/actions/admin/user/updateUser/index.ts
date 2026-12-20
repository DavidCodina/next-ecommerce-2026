'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { prisma } from '@/lib/db/prisma'
import { codes, serializeData, formatZodErrors } from '@/utils'
import { getServerSession } from '@/server-utils'
import {
  // UUIDSchema
  AdminUpdateUserSchema
} from '@/lib/validators'

import type { ResponsePromise, User } from '@/types'

type AdminUpdateUserSchemaInput = z.input<typeof AdminUpdateUserSchema>
type ResponseData = User
type UpdateUserResponsePromise = ResponsePromise<ResponseData | null>
type UpdateUser = (userId: string, input: AdminUpdateUserSchemaInput) => UpdateUserResponsePromise
// type UpdateUserByIdResolvedResponse = Awaited<UpdateUserResponsePromise>

/* ========================================================================

======================================================================== */

export const updateUser: UpdateUser = async (userId, input) => {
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
        userId Validation
    ====================== */

    // # For now don't do this. Currently, the userId is NOT a UUID.
    // # Instead it's Better Auth's default id format.

    // const { data: validatedUserId, error: _userIdError, success: userIdSuccess } = UUIDSchema.safeParse(userId)

    // if (userIdSuccess !== true) {
    //   return {
    //     code: codes.BAD_REQUEST,
    //     data: null,
    //     message: 'Invalid `userId`.',
    //     success: false
    //   }
    // }

    /* ======================
        Input Validation
    ====================== */

    const {
      data: zodData,
      error: zodError,
      success: zodSuccess
    } = AdminUpdateUserSchema.safeParse({
      name: input.name,
      role: input.role
      // email: input.email,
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
         Existence Check
    ====================== */

    const userExists = await prisma.user.findFirst({
      where: {
        id: userId // # validatedUserId
      }
    })

    if (!userExists) {
      return {
        code: codes.NOT_FOUND,
        data: null,
        message: 'User not found.',
        success: true
      }
    }

    /* ======================
            Update
    ====================== */

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      // Prisma ignores keys whose value is `undefined`, so only the fields that
      // were actually sent get updated.
      data: zodData
    })

    // ! Don't do this!
    revalidatePath('/admin/users')

    /* ======================
            Response
    ====================== */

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
