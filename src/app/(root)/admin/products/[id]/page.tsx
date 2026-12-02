import { notFound } from 'next/navigation'

import { Page, PageContainer, Title } from '@/components'
import { getProductById } from '@/server-functions'
import { UpdateProductForm } from './UpdateProductForm'

import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Update Product'
}

/* ========================================================================
                          PageAdminProductUpdate 
======================================================================== */

export const instant = false

const PageAdminProductUpdate = async (props: {
  params: Promise<{
    id: string
  }>
}) => {
  const { id } = await props.params
  const { code, data: product, success } = await getProductById(id)

  // # This works, but I would prefer not to do use notFound().
  if (success === false || code === 'NOT_FOUND' || !product) {
    return notFound()
  }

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
          UPDATE PRODUCT
        </Title>

        <UpdateProductForm product={product} />
      </PageContainer>
    </Page>
  )
}

export default PageAdminProductUpdate
