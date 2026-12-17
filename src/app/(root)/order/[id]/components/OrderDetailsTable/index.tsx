'use client'

import Link from 'next/link'
// ❌ import Image from 'next/image'
import { PayPalButtons, PayPalScriptProvider, usePayPalScriptReducer } from '@paypal/react-paypal-js'
import { toast } from 'sonner'

import { formatCurrency } from '@/utils'
import { formatDateTime } from '@/utils/formatDateTime'
import { Badge, ImageWithFallback, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components'
import { MarkAsPaidButton } from './MarkAsPaidButton'
import { MarkAsDeliveredButton } from './MarkAsDeliveredButton'
import { Order } from '@/types'

import { createPayPalOrder, approvePayPalOrder } from '@/actions'
import { StripeForm } from '../StripeForm'

type OrderDetailsTableProps = {
  order: Omit<Order, 'user'> & {
    user: { name: string; email: string }
  }
  paypalClientId: string
  isAdmin: boolean
  stripeClientSecret: string | null
}

const PrintLoadingState = () => {
  const [{ isPending, isRejected }] = usePayPalScriptReducer()
  let status = ''

  if (isPending) {
    status = 'Loading PayPal...'
  } else if (isRejected) {
    status = 'Error Loading PayPal'
  }
  return status
}

/* ========================================================================

======================================================================== */
// # Technically, this is not a table, so we should probably rename it.

export const OrderDetailsTable = ({ order, paypalClientId, isAdmin, stripeClientSecret }: OrderDetailsTableProps) => {
  const {
    shippingAddress,
    orderItems,
    itemsPrice,
    shippingPrice,
    taxPrice,
    totalPrice,
    paymentMethod,
    isDelivered,
    isPaid,
    paidAt,
    deliveredAt,
    paymentStatus: paymentStatus
  } = order

  const paid = isPaid && paidAt !== null
  const pending = !paid && paymentStatus.status === 'PENDING'
  const failed = !paid && paymentStatus.status === 'FAILED'
  const unpaid = !paid && !pending && !failed

  /* ======================

  ====================== */
  // type PayPalButtonCreateOrder = (data: CreateOrderData, actions: CreateOrderActions) => Promise<string>;

  const handleCreatePayPalOrder = async () => {
    const { data, message, success } = await createPayPalOrder(order.id)
    if (success !== true) {
      toast.error(message)
    }
    return data?.paypalOrderId || ''
  }

  /* ======================

  ====================== */
  // type PayPalButtonOnApprove = (data: OnApproveData, actions: OnApproveActions) => Promise<void>;

  const handleApprovePayPalOrder = async (data: { orderID: string }) => {
    const { message, success } = await approvePayPalOrder(order.id, data)

    if (success !== true) {
      toast.error(message)
    } else {
      toast.success(message)
    }
  }

  /* ======================
    renderPaymentBadge()
  ====================== */
  // Note: paymentStatus.status itself never specifies whether
  // an order is "PAID", only if it's "COMPLETED". While we could
  // use that to indicate that it's been paid, the order also has
  // a very explicit isPaid and paidAt, which are preferrable here.

  const renderPaymentBadge = () => {
    if (paid) {
      return (
        <Badge className='ml-auto flex' variant='success'>
          Paid: {formatDateTime(new Date(paidAt)).dateTime}
        </Badge>
      )
    }

    if (pending) {
      return (
        <Badge className='ml-auto flex' variant='info'>
          Pending...
        </Badge>
      )
    }

    if (failed) {
      return (
        <Badge className='ml-auto flex' variant='destructive'>
          Failed
        </Badge>
      )
    }

    if (unpaid) {
      return (
        <Badge className='ml-auto flex' variant='destructive'>
          Unpaid
        </Badge>
      )
    }

    // This never happens based on the above conditions.
    return (
      <Badge className='ml-auto flex' variant='warning'>
        Unknown
      </Badge>
    )
  }

  /* ======================
    renderPaymentForm()
  ====================== */

  const renderPaymentForm = () => {
    // PayPal Payment: When you click on the PayPal button during development it will open up an overlay from sandbox.paypal.com
    // You will be prompted for your email and password. Here the password is referring to the Personal account email
    // and Password. You can find those here: https://developer.paypal.com/dashboard/accounts/edit/... @personal.example.com
    if (!paid && !pending && paymentMethod === 'PayPal') {
      return (
        <div>
          <PayPalScriptProvider options={{ clientId: paypalClientId }}>
            <PrintLoadingState />
            <PayPalButtons createOrder={handleCreatePayPalOrder} onApprove={handleApprovePayPalOrder} />
          </PayPalScriptProvider>
        </div>
      )
    }

    // Stripe Payment
    if (!paid && !pending && paymentMethod === 'Stripe' && stripeClientSecret) {
      return (
        <StripeForm
          clientSecret={stripeClientSecret}
          // ❌  orderId={order.id}

          // Note: a value like 1.15 can't be represented exactly in binary.
          // When you multiply it by 100 you end up with: 114.99999999999999.
          // The fix: round after multiplying.
          // ❌  priceInCents={Math.round(Number(order.totalPrice) * 100)}
        />
      )
    }

    return null
  }

  /* ======================
          return
  ====================== */
  // # There's still some broken responsive behavior around the second section
  // # when the columns are stacked.

  return (
    <div className='grid md:grid-cols-3 md:gap-5'>
      <section className='overlow-x-auto col-span-2 space-y-4'>
        {/* =====================
          Card 1: Payment Method
        ===================== */}

        <div className='bg-card space-y-2 rounded-lg border p-4'>
          <h2 className='text-primary text-lg font-semibold'>Payment Method</h2>

          <p className='font-mono'>{paymentMethod}</p>

          {renderPaymentBadge()}
        </div>

        {/* =====================
        Card 2: Shipping Address
        ===================== */}

        <div className='bg-card space-y-2 rounded-lg border p-4'>
          <h2 className='text-primary text-lg font-semibold'>Shipping Address</h2>

          <p>{shippingAddress.fullName}</p>

          <p>
            {shippingAddress.streetAddress}, {shippingAddress.city}
            {shippingAddress.postalCode}, {shippingAddress.country}
          </p>

          {isDelivered && deliveredAt !== null ? (
            <Badge className='ml-auto flex' variant='secondary'>
              Delivered: {formatDateTime(new Date(deliveredAt)).dateTime}
            </Badge>
          ) : (
            <Badge className='ml-auto flex' variant='destructive'>
              Not Delivered
            </Badge>
          )}
        </div>

        {/* =====================
          Card 3: Order Items
        ===================== */}

        <div className='bg-card space-y-4 rounded-lg border p-4'>
          <h2 className='text-primary text-lg font-semibold'>Order Items</h2>

          <Table tableContainerClassName='rounded-lg'>
            <TableHeader>
              <TableRow>
                <TableHead>Item</TableHead>
                <TableHead>Quantity</TableHead>
                <TableHead className='text-right'>Price</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {Array.isArray(orderItems) &&
                orderItems.map((item) => (
                  <TableRow key={item.slug}>
                    <TableCell>
                      <Link href={`/product/{item.slug}`} className='flex items-center'>
                        <ImageWithFallback src={item.image} alt={item.name} width={50} height={50} />
                        <span className='px-2'>{item.name}</span>
                      </Link>
                    </TableCell>

                    <TableCell>
                      <span className='px-2'>{item.qty}</span>
                    </TableCell>

                    <TableCell className='text-right'>{formatCurrency(item.price)}</TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </div>
      </section>

      <section>
        {/* =====================
              Card 4: Items
        ===================== */}

        <div className='bg-card space-y-2 rounded-lg border p-4'>
          <div className='flex justify-between'>
            <div className='text-primary font-semibold'>Items</div>
            <div>{formatCurrency(itemsPrice)}</div>
          </div>

          <div className='flex justify-between'>
            <div className='text-primary font-semibold'>Tax</div>
            <div>{formatCurrency(taxPrice)}</div>
          </div>

          <div className='flex justify-between'>
            <div className='text-primary font-semibold'>Shipping</div>
            <div>{formatCurrency(shippingPrice)}</div>
          </div>

          <div className='flex justify-between'>
            <div className='text-primary font-semibold'>Total</div>
            <div>{formatCurrency(totalPrice)}</div>
          </div>

          {renderPaymentForm()}

          {isAdmin && !isPaid && paymentMethod === 'CashOnDelivery' && <MarkAsPaidButton orderId={order.id} />}

          {/* 
          # This is kind of weird. Initially, it was added with COD in mind, but presumably an order doesn't get
          # updated to delivered unless it's done manually by an admin. Of course, that's not practical.
          # So... How does such a field normally get updated? Would it be through some kind of USPS/UPS/FedEx webhook?
          */}
          {isAdmin && isPaid && !isDelivered && <MarkAsDeliveredButton orderId={order.id} />}
        </div>
      </section>
    </div>
  )
}
