import { Page, PageContainer, Title } from '@/components'
import { CreateProductForm } from './CreateProductForm'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Create Product'
}

/* ========================================================================
                            PageAdminProductsCreate
======================================================================== */

const PageAdminProductsCreate = async () => {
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
          CREATE PRODUCT
        </Title>

        <CreateProductForm />
      </PageContainer>
    </Page>
  )
}

export default PageAdminProductsCreate
