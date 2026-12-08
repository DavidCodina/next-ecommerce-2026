import { Metadata } from 'next'

import { getServerSession } from '@/server-utils'
import { Page, PageContainer, Title } from '@/components'
import { CheckoutSteps } from '@/components/CheckoutSteps'
import { PaymentMethodForm } from './PaymentMethodForm'

export const metadata: Metadata = {
  title: 'Payment Method'
}

/* ========================================================================

======================================================================== */

export const instant = false

const PaymentMethodPage = async () => {
  const session = await getServerSession()
  const paymentMethod = session?.user.paymentMethod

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
          PAYMENT
        </Title>

        <CheckoutSteps current={2} />
        <PaymentMethodForm preferredPaymentMethod={paymentMethod} />
      </PageContainer>
    </Page>
  )
}

export default PaymentMethodPage
