import { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { getMyCart } from '@/server-functions'

import { Page, PageContainer, Title } from '@/components'
import { getServerSession } from '@/server-utils'
import { CheckoutForm } from './CheckoutForm'
import type { UserAddress } from '@/types'

export const metadata: Metadata = {
  title: 'Shipping Address'
}

/* ========================================================================

======================================================================== */

// ^ The problem I have with this application flow is that it forces the user
// ^ to register and/or login to continue (i.e., '/checkout' is a private route).
// ^ An alternative solution could be make this public, but store the shipping address in
// ^ context.

export const instant = false

const CheckoutPage = async () => {
  ///////////////////////////////////////////////////////////////////////////
  //
  // Note: The advantage of getting the session from the server is that it will
  // ALWAYS be fresh. Suppose a user logs in and there's no user.address
  // or user.paymentMethod at that time. When they complete this form the
  // user is updated in the database. Let's say the user then navigates to
  // the /create-order route, but then navigates back to this page. At that
  // point, the call to getServerSession() will auth.api.getSession(), which
  // in turn gets FRESH session data each time. This means the user.address
  // and user.paymentMethod will exist on the BETTER AUTH session the second
  // time around, WITHOUT having to log in and log out again. In general, that's
  // why we should prefer getting the auth session from the server, rather than
  // the client whenever possible.
  //
  ///////////////////////////////////////////////////////////////////////////
  const session = await getServerSession()
  const userAddress = session?.user.address
  const preferredPaymentMethod = session?.user.paymentMethod

  const { data: cart } = await getMyCart()

  if (!cart || cart.items.length === 0) redirect('/cart')

  /* ======================
          return
  ====================== */

  return (
    <Page>
      <PageContainer>
        <Title
          as='h2'
          style={{
            marginBottom: 50,
            textAlign: 'center'
          }}
        >
          CHECKOUT
        </Title>

        <CheckoutForm userAddress={userAddress as UserAddress | null} preferredPaymentMethod={preferredPaymentMethod} />
      </PageContainer>
    </Page>
  )
}

export default CheckoutPage
