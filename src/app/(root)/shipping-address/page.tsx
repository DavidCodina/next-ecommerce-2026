import { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { getMyCart } from '@/server-functions'
import { CheckoutSteps } from '@/components/CheckoutSteps'
import { Page, PageContainer, Title } from '@/components'
import { getServerSession } from '@/server-utils'
import { ShippingAddressForm } from './ShippingAddressForm'
import type { UserAddress } from '@/types'

export const metadata: Metadata = {
  title: 'Shipping Address'
}

/* ========================================================================

======================================================================== */
// ^ The problem I have with this application flow is that it forces the user
// ^ to register and/or login to continue (i.e., '/shipping-address' is a private route).
// ^ An alternative solution could be make this public, but store the shipping address in
// ^ context.

export const instant = false

const ShippingAddressPage = async () => {
  const session = await getServerSession()
  const userAddress = session?.user.address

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
          SHIPPING
        </Title>

        <CheckoutSteps current={1} />
        <ShippingAddressForm userAddress={userAddress as UserAddress | null} />
      </PageContainer>
    </Page>
  )
}

export default ShippingAddressPage
