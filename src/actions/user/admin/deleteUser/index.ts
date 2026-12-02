'use server'

import { revalidatePath } from 'next/cache'

import { prisma } from '@/lib/db/prisma'
import { codes } from '@/utils'
import { getServerSession } from '@/server-utils'
// # import { UUIDSchema } from '@/lib/validators'

import type { ResponsePromise } from '@/types'

type DeleteUserResponsePromise = ResponsePromise<null>
type DeleteUser = (userId: string) => DeleteUserResponsePromise
// type DeleteUserByIdResolvedResponse = Awaited<DeleteUserResponsePromise>

/* ========================================================================

======================================================================== */
// # This needs further checks:
// #
// # 1. No one should be able to delete an admin if it's the last admin.
// # 2. etc.

// # More generally, the idea of hard deleting a user seems like a bad idea.

export const deleteUser: DeleteUser = async (userId) => {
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
          Self Check
    ====================== */

    if (session.user.id === userId) {
      return {
        code: codes.CONFLICT,
        data: null,
        message: 'An admin may not delete themselves through this path.',
        success: false
      }
    }

    /* ======================
         Existence Check.
    ====================== */
    ///////////////////////////////////////////////////////////////////////////
    //
    // If you don't do this, then the user.delete() call
    // would simply error out, and you'd get a more generic code/message.
    //
    // DELETE-style operations are usually treated as idempotent,
    // so calling it twice leaves the system in the same end state.
    //
    // It's not wrong to do this as an alternative, but there should be some
    // practical reason why this is necessary.
    //
    //   if (!userExists) {
    //     return {
    //       code: codes.NOT_FOUND,
    //       data: null,
    //       message: 'User not found.',
    //       success: false
    //     }
    //   }
    //
    ///////////////////////////////////////////////////////////////////////////

    const userExists = await prisma.user.findFirst({
      where: {
        id: userId // # validatedUserId
      }
    })

    if (!userExists) {
      return {
        code: codes.DELETED,
        data: null,
        message: 'Product to delete not found.',
        success: true
      }
    }

    /* ======================
            Deletion
    ====================== */

    const _deletedUser = await prisma.user.delete({
      where: {
        id: userId // # validatedUserId
      }
    })

    // ! We should not need to do this if our pages aren't cached.
    revalidatePath('/admin/users')

    /* ======================
            Response
    ====================== */

    return {
      code: codes.DELETED,
      data: null,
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
