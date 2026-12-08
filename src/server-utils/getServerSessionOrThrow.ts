import 'server-only'
import { redirect } from 'next/navigation'
import { getServerSession } from './getServerSession'
import type { Route } from 'next'

/** An abstraction built on top of getServerSession that ensures TypeScript that the session will be present.
 * Technically, it's throwing a redirect, which won't actually cause an error. However, it still gives
 * TypeScript the same confidence that sesssion exists.
 */
export const getServerSessionOrThrow = async (callbackUrl?: Route) => {
  const session = await getServerSession()

  if (!session) {
    //  throw new Error('Possible developer error: getServerSessionOrThrow() should not be used within public API routes.')

    if (callbackUrl) {
      const encodedCallbackUrl = encodeURIComponent(callbackUrl)
      redirect(`/login?callbackUrl=${encodedCallbackUrl}`)
    } else {
      redirect('/login')
    }
  }

  return session
}
