import { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { getUserById } from '@/server-functions'
import { Page, PageContainer, Title } from '@/components'
import { UpdateUserForm } from './UpdateUserForm'

export const metadata: Metadata = { title: 'Update User' }

type Params = Promise<{ id: string }>
type PageProps = { params: Params }

/* ========================================================================
                            PageAdminUserUpdate
======================================================================== */

export const instant = false

const PageAdminUserUpdate = async (props: PageProps) => {
  // # Here we should ask AI what's the best practice for validating params.
  const { id } = await props.params

  const { data: user } = await getUserById(id)

  // ! Change this eventually...
  if (!user) notFound()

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
          UPDATE USER (ADMIN)
        </Title>
        <UpdateUserForm user={user} />
      </PageContainer>
    </Page>
  )
}

export default PageAdminUserUpdate
