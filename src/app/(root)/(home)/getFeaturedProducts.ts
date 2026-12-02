import { prisma } from '@/lib/db/prisma'
import { codes, serializeData } from '@/utils'

// # Add types here...

/* ========================================================================

======================================================================== */

export const getFeaturedProducts = async () => {
  try {
    const data = await prisma.product.findMany({
      where: { isFeatured: true },
      orderBy: { createdAt: 'desc' },
      take: 4
    })

    const serialized = serializeData(data)

    return {
      code: codes.OK,
      data: serialized,
      message: 'success.',
      success: true
    }
  } catch (_err) {
    // In practice, this should never happen.
    return {
      code: codes.INTERNAL_SERVER_ERROR,
      data: null,
      success: false,
      message: 'Internal server error.'
    }
  }
}
