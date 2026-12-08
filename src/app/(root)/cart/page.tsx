import CartTable from './CartTable'
import { getMyCart } from '@/server-functions'

import { Page, PageContainer, Title } from '@/components'

export const metadata = {
  title: 'Shopping Cart'
}

/* ========================================================================

======================================================================== */

export const instant = false

const PageCart = async () => {
  const { data: cart } = await getMyCart()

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
          CART
        </Title>

        <CartTable cart={cart || undefined} />
      </PageContainer>
    </Page>
  )
}

export default PageCart
