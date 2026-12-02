import Link from 'next/link'

import { getAllOrders } from '@/server-functions'
import { formatCurrency } from '@/utils/formatCurrency'
import { formatDateTime } from '@/utils/formatDateTime'
import { formatId } from '@/utils/formatId'
import {
  Button,
  Table,
  Page,
  PageContainer,
  Title,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components'
import { ServerPagination } from '@/components/ServerPagination'
import { DeleteOrderDialog } from './DeleteOrderDialog'

import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Admin Orders'
}

type SearchParams = Promise<{ page: string; query: string }>

type PageProps = {
  searchParams: SearchParams
}

/* ========================================================================
                                PageAdminOrders
======================================================================== */
// # We need to be able to add the query filter

export const instant = false

const PageAdminOrders = async (props: PageProps) => {
  // # Here we should ask AI what's the best practice for validating the searchParm.
  // # In theory, someone could still pass in 'abc123'
  const { page = 1, query = '' } = await props.searchParams
  const pageAsNumber = Number(page)

  const {
    data,
    // message,
    success
  } = await getAllOrders({
    // limit: 1 // Defaults to Infinity
    page: pageAsNumber,
    query: query
  })

  /* ======================
        renderOrders()
  ====================== */

  const renderOrders = () => {
    if (success !== true || data === null) {
      // # return <Alert />
      return null
    }

    const { orders, pages } = data
    const pagination = pages > 1 && <ServerPagination page={pageAsNumber} pages={pages} />

    return (
      <>
        <Table tableContainerClassName='rounded-lg'>
          <TableHeader>
            <TableRow className='*:whitespace-nowrap'>
              <TableHead>ID</TableHead>
              <TableHead>DATE</TableHead>
              <TableHead>BUYER</TableHead>
              <TableHead>TOTAL</TableHead>
              <TableHead>PAID</TableHead>
              <TableHead>DELIVERED</TableHead>
              <TableHead>ACTIONS</TableHead>
            </TableRow>
          </TableHeader>

          {orders.length === 0 ? (
            <TableBody>
              <TableRow className='*:whitespace-nowrap'>
                <TableCell colSpan={7}>
                  <div className='flex justify-center py-4'>No Orders found...</div>
                </TableCell>
              </TableRow>
            </TableBody>
          ) : (
            <TableBody>
              {orders.map((order) => (
                <TableRow key={order.id} className='*:whitespace-nowrap'>
                  <TableCell title={order.id}>{formatId(order.id)}</TableCell>
                  <TableCell>{formatDateTime(new Date(order.createdAt)).dateTime}</TableCell>
                  <TableCell>{order.user.name}</TableCell>
                  <TableCell>{formatCurrency(order.totalPrice)}</TableCell>

                  <TableCell>
                    {order.isPaid && order.paidAt ? formatDateTime(new Date(order.paidAt)).dateTime : 'Not Paid'}
                  </TableCell>

                  <TableCell>
                    {order.isDelivered && order.deliveredAt
                      ? formatDateTime(new Date(order.deliveredAt)).dateTime
                      : 'Not Delivered'}
                  </TableCell>

                  <TableCell>
                    <div className='flex gap-2'>
                      <Button asChild size='xs'>
                        <Link href={`/order/${order.id}`}>Details</Link>
                      </Button>

                      {/* ⚠️ This is probably a feature you don't want in a production app.
                      Not even admins should be allowed to delete orders. From a business
                      perspective that would be very bad. You could provide the ability to 
                      mark an order as archived, then use that to filter orders, but outright
                      deleting an order is a bad idea. */}
                      <DeleteOrderDialog deleteId={order.id} />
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
          <Link href='/admin/orders'>Remove Filter</Link>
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
          ORDERS (ADMIN)
        </Title>

        {renderControls()}
        {renderOrders()}
      </PageContainer>
    </Page>
  )
}

export default PageAdminOrders
