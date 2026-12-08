import { Page, PageContainer, Title } from '@/components'

import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Test',
  description: 'A Test Page'
}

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
      </PageContainer>
    </Page>
  )
}

export default PageTest
