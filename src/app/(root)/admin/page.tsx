import Link from 'next/link'
import { BadgeDollarSign, Barcode, CreditCard, Users } from 'lucide-react'

import { adminGetOrderSummary } from '@/actions'
import { formatCurrency } from '@/utils/formatCurrency'
import { formatNumber } from '@/utils/formatNumber'
import { formatDateTime } from '@/utils/formatDateTime'
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Page,
  PageContainer,
  Table,
  TableHeader,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Title
} from '@/components'

import type { Metadata } from 'next'

import { Charts } from './Charts'

export const metadata: Metadata = {
  title: 'Admin',
  description: 'The Admin Page'
}

/* ========================================================================
                                PageAdmin
======================================================================== */

export const instant = false

const PageAdmin = async () => {
  const {
    data: summary,
    // message,
    success
  } = await adminGetOrderSummary()

  /* ======================
       renderDashboard()
  ====================== */

  const renderDashboard = () => {
    if (!summary || success !== true) {
      // Todo: Return an alert here!
      return null
    }

    const recentSalesTable = (
      <Table tableContainerClassName='rounded-lg' size='sm'>
        <TableHeader>
          <TableRow className='*:whitespace-nowrap'>
            <TableHead>BUYER</TableHead>
            <TableHead>DATE</TableHead>
            <TableHead>TOTAL</TableHead>
            <TableHead>ACTIONS</TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {summary.latestSales.map((order) => (
            <TableRow className='*:whitespace-nowrap' key={order.id}>
              <TableCell>{order?.user?.name ? order.user.name : 'Deleted User'}</TableCell>
              <TableCell>{formatDateTime(new Date(order.createdAt)).dateOnly}</TableCell>
              <TableCell>{formatCurrency(order.totalPrice)}</TableCell>
              <TableCell>
                <Button asChild size='xs'>
                  <Link href={`/order/${order.id}`}>Details</Link>
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    )

    return (
      <div className='space-y-4'>
        {/* =====================
                Section 1
        ===================== */}

        <section className='grid gap-4 md:grid-cols-2 lg:grid-cols-4'>
          <Card>
            <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
              <CardTitle className='text-primary text-lg'>Total Revenue</CardTitle>
              <BadgeDollarSign />
            </CardHeader>
            <CardContent>
              <div className='text-2xl font-bold'>
                {formatCurrency(summary.totalSales._sum.totalPrice?.toString() || 0)}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
              <CardTitle className='text-primary text-lg'>Sales</CardTitle>
              <CreditCard />
            </CardHeader>
            <CardContent>
              <div className='text-2xl font-bold'>{formatNumber(summary.ordersCount)}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
              <CardTitle className='text-primary text-lg'>Customers</CardTitle>
              <Users />
            </CardHeader>
            <CardContent>
              <div className='text-2xl font-bold'>{formatNumber(summary.usersCount)}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
              <CardTitle className='text-primary text-lg'>Products</CardTitle>
              <Barcode />
            </CardHeader>
            <CardContent>
              <div className='text-2xl font-bold'>{formatNumber(summary.productsCount)}</div>
            </CardContent>
          </Card>
        </section>

        {/* =====================
                Section 2
        ===================== */}

        <section className='grid gap-4 md:grid-cols-2 lg:grid-cols-7'>
          <Card className='md:col-span-2 lg:col-span-3'>
            <CardHeader>
              <CardTitle className='text-primary text-lg'>Overview</CardTitle>
            </CardHeader>
            <CardContent>
              <Charts
                data={{
                  salesData: summary.salesData
                }}
              />
            </CardContent>
          </Card>

          <Card className='md:col-span-2 lg:col-span-4'>
            <CardHeader>
              <CardTitle className='text-primary text-lg'>Recent Sales</CardTitle>
            </CardHeader>
            <CardContent>{recentSalesTable}</CardContent>
          </Card>
        </section>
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
          ADMIN
        </Title>

        {renderDashboard()}
      </PageContainer>
    </Page>
  )
}

export default PageAdmin
