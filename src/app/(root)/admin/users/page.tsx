import { Metadata } from 'next'
import Link from 'next/link'
import { Pencil } from 'lucide-react'

import { formatId } from '@/utils/formatId'
import {
  Badge,
  Button,
  Page,
  PageContainer,
  Title,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components'

import { getAllUsers } from '@/server-functions'
import { ServerPagination } from '@/components/ServerPagination'
import { DeleteUserDialog } from './DeleteUserDialog'

export const metadata: Metadata = {
  title: 'Admin Users'
}

type SearchParams = Promise<{
  page: string
  query: string
}>

type PageProps = {
  searchParams: SearchParams
}

/* ========================================================================
                            PageAdminUsers
======================================================================== */

export const instant = false

const PageAdminUsers = async (props: PageProps) => {
  // # Here we should ask AI what's the best practice for validating the searchParam.
  // # In theory, someone could still pass in 'abc123'
  const { page = 1, query = '' } = await props.searchParams
  const pageAsNumber = Number(page)

  const {
    data,
    // message,
    success
  } = await getAllUsers({
    // limit: 1 // Defaults to Infinity
    page: pageAsNumber,
    query: query
  })

  /* ======================
        renderUsers()
  ====================== */

  const renderUsers = () => {
    if (success !== true || data === null) {
      // # return <Alert />
      return null
    }

    const { users, pages } = data
    const pagination = pages > 1 && <ServerPagination page={pageAsNumber} pages={pages} />

    return (
      <>
        <Table tableContainerClassName='rounded-lg'>
          <TableHeader>
            <TableRow className='*:whitespace-nowrap'>
              <TableHead>ID</TableHead>
              <TableHead>NAME</TableHead>
              <TableHead>EMAIL</TableHead>
              <TableHead>ROLE</TableHead>
              <TableHead>ACTIONS</TableHead>
            </TableRow>
          </TableHeader>

          {users.length === 0 ? (
            <TableBody>
              <TableRow className='*:whitespace-nowrap'>
                <TableCell colSpan={5}>
                  <div className='flex justify-center py-4'>No Users found...</div>
                </TableCell>
              </TableRow>
            </TableBody>
          ) : (
            <TableBody>
              {users.map((user) => (
                <TableRow key={user.id} className='*:whitespace-nowrap'>
                  <TableCell>{formatId(user.id)}</TableCell>
                  <TableCell>{user.name}</TableCell>
                  <TableCell>{user.email}</TableCell>

                  <TableCell>
                    {user.role === 'ADMIN' ? (
                      <Badge className='min-w-15' variant='primary'>
                        ADMIN
                      </Badge>
                    ) : (
                      <Badge className='min-w-15' variant='primary'>
                        USER
                      </Badge>
                    )}
                  </TableCell>

                  <TableCell>
                    <div className='flex gap-2'>
                      <Button asChild leftSection={<Pencil />} size='xs' variant='info'>
                        <Link href={`/admin/users/${user.id}`}>Edit</Link>
                      </Button>

                      {/* ⚠️ This is probably a feature you don't want in a production app.
                      Not even admins should be allowed to hard delete users. From a business
                      perspective that would be very bad. You could provide the ability to 
                      mark a user as archived, then use that to filter users, but outright
                      deleting a user is a bad idea. */}
                      <DeleteUserDialog deleteId={user.id} />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          )}
        </Table>

        {pagination}
      </>
    )
  }

  /* ======================
      renderControls()
  ====================== */

  const renderControls = () => {
    if (!query) return null

    return (
      <div className='mb-2 flex flex-wrap items-center justify-between'>
        <div className='text-sm'>
          Filter: <span className='italic'>{query}</span>
        </div>

        <Button size='xs' asChild>
          <Link href='/admin/users'>Remove Filter</Link>
        </Button>
      </div>
    )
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
          USERS (ADMIN)
        </Title>

        {renderControls()}
        {renderUsers()}
      </PageContainer>
    </Page>
  )
}

export default PageAdminUsers
