import Link from 'next/link'

import { Button, Page, PageContainer, Title } from '@/components'
import { getMyOrders } from '@/actions'
import { formatCurrency } from '@/utils'
import { formatDateTime } from '@/utils/formatDateTime'
import { formatId } from '@/utils/formatId'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components'
import { ServerPagination } from '@/components/ServerPagination'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: {
    absolute: 'Orders'
  },
  description: 'The Orders Page'
}

type PageProps = {
  searchParams: Promise<{ page: string }>
}

/* ========================================================================

======================================================================== */

export const instant = false

const PageUserOrders = async (props: PageProps) => {
  // # Here we should ask AI what's the best practice for validating the searchParm.
  // # In theory, someone could still pass in 'abc123'
  const { page = '1' } = await props.searchParams
  const pageAsNumber = Number(page)

  const { data, success } = await getMyOrders({
    page: pageAsNumber
    // limit: 1 // Defaults to Infinity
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
        <Table tableContainerClassName='rounded-lg' bordered>
          <TableHeader>
            <TableRow className='*:whitespace-nowrap'>
              <TableHead>ID</TableHead>
              <TableHead>DATE</TableHead>
              <TableHead>TOTAL</TableHead>
              <TableHead>PAID</TableHead>
              <TableHead>DELIVERED</TableHead>
              <TableHead>ACTIONS</TableHead>
            </TableRow>
          </TableHeader>

          {orders.length === 0 ? (
            <TableBody>
              <TableRow className='*:whitespace-nowrap'>
                <TableCell colSpan={6}>
                  <div className='flex justify-center py-4'>No Orders found...</div>
                </TableCell>
              </TableRow>
            </TableBody>
          ) : (
            <TableBody>
              {orders.map((order) => (
                <TableRow className='*:whitespace-nowrap' key={order.id}>
                  <TableCell>{formatId(order.id)}</TableCell>

                  <TableCell>{formatDateTime(new Date(order.createdAt)).dateTime}</TableCell>

                  <TableCell>{formatCurrency(order.totalPrice)}</TableCell>

                  <TableCell>
                    {/* 
                    # Would be good if we had an isISOString() guard.
                    */}
                    {order.paymentStatus.paidAt
                      ? formatDateTime(new Date(order.paymentStatus.paidAt)).dateTime
                      : 'Not Paid'}
                  </TableCell>

                  <TableCell>
                    {order.isDelivered && order.deliveredAt
                      ? formatDateTime(new Date(order.deliveredAt)).dateTime
                      : 'Not Delivered'}
                  </TableCell>

                  <TableCell>
                    <Button asChild size='xs'>
                      <Link href={`/order/${order.id}`}>Details</Link>
                    </Button>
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
          ORDERS
        </Title>

        {renderOrders()}
      </PageContainer>
    </Page>
  )
}

export default PageUserOrders
