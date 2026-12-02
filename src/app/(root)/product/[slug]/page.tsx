import { Page, PageContainer, Title } from '@/components'
import { Content } from './Content'

export const instant = false

/* ========================================================================

======================================================================== */

const ProductDetailsPage = async (props: { params: Promise<{ slug: string }> }) => {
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
          Product Details
        </Title>

        <Content params={props.params} />
      </PageContainer>
    </Page>
  )
}

export default ProductDetailsPage
