import { Page, PageContainer, Title } from '@/components'

import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Test',
  description: 'A Test Page'
}

// import  PurchaseReceiptEmail  from '@/lib/email/sendPurchaseReceipt/PurchaseReceiptEmail'

export type OrderItem = {
  productId: string
  slug: string
  image: string
  name: string
  price: string
  qty: number
}

// const mockOrder: any = {
//   id: 'abc123',
//   createdAt: '2026-12-11 19:01:37.753',
//   totalPrice: '123.45',
//   orderItems: [
//     {
//       productId: '1',
//       slug: 'mock-item-1',
//       image: '/images/image-not-available.png',
//       name: 'Mock Item 1',
//       price: '123.45',
//       qty: 1
//     }
//   ]
// }

/* ========================================================================
              
======================================================================== */

export const instant = false

const PageTest = async () => {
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
          Test Page
        </Title>

        {/* <PurchaseReceiptEmail order={mockOrder} /> */}
      </PageContainer>
    </Page>
  )
}

export default PageTest
