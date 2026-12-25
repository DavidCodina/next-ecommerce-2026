import { Metadata } from 'next'
import Link from 'next/link'
// ❌ import Image from 'next/image'
import { redirect } from 'next/navigation'

import { getServerSessionOrThrow } from '@/server-utils'
import { getMyCart } from '@/server-functions'
import {
  Button,
  ImageWithFallback,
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
import { CheckoutSteps } from '@/components/CheckoutSteps'

import type { UserAddress } from '@/types'

import { formatCurrency } from '@/utils'
import { CreateOrderButton } from './CreateOrderButton'

export const metadata: Metadata = {
  title: 'Place Order'
}

/* ========================================================================

======================================================================== */

export const instant = false

const CreateOrderPage = async () => {
  const session = await getServerSessionOrThrow()

  const user = session?.user
  const userAddress = session?.user.address as UserAddress | null
  const paymentMethod = session?.user.paymentMethod

  // This compliments the userAddress check in createOrder server action.
  if (!userAddress) redirect('/shipping-address')

  // This compliments the paymentMethod check in createOrder server action.
  if (!paymentMethod) redirect('/payment-method')

  const { data: cart } = await getMyCart()

  // This compliments the cart check in createOrder server action.
  if (!cart || cart.items.length === 0) redirect('/cart')

  /* ======================
        renderGrid()
  ====================== */

  const renderGrid = () => {
    // Todo: Here we probably don't want to use grid
    return (
      <div className='grid md:grid-cols-3 md:gap-5'>
        <section className='space-y-4 overflow-x-auto md:col-span-2'>
          {/* =====================
          Card 1: Shipping Address
          ===================== */}

          <div className='bg-card space-y-2 rounded-lg border p-4'>
            <h2 className='text-primary text-lg font-semibold'>Shipping Address</h2>

            <p>{userAddress.fullName}</p>
            <p>
              {userAddress.streetAddress}, {userAddress.city} {userAddress.postalCode}, {userAddress.country}{' '}
            </p>
            <div className='mt-3'>
              <Link href='/shipping-address'>
                <Button className='ml-auto flex min-w-25' size='sm'>
                  Edit
                </Button>
              </Link>
            </div>
          </div>

          {/* =====================
          Card 2: Payment Method
          ===================== */}

          <div className='bg-card space-y-2 rounded-lg border p-4'>
            <h2 className='text-primary text-lg font-semibold'>Payment Method</h2>
            <p>{user.paymentMethod}</p>
            <div className='mt-3'>
              <Link href='/payment-method'>
                <Button className='ml-auto flex min-w-25' size='sm'>
                  Edit
                </Button>
              </Link>
            </div>
          </div>

          {/* =====================
          Card 3: Ordered Items (i.e., cart)
          ===================== */}

          <div className='bg-card space-y-2 rounded-lg border p-4'>
            <h2 className='text-primary text-lg font-semibold'>Your Order</h2>

            <Table tableContainerClassName='rounded-lg'>
              <TableHeader>
                <TableRow>
                  <TableHead>Item</TableHead>
                  <TableHead>Quantity</TableHead>
                  <TableHead className='text-right'>Price</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {cart.items.map((item) => (
                  <TableRow key={item.slug}>
                    <TableCell>
                      <Link href={`/product/${item.slug}`} className='flex items-center'>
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
          <div className='bg-card space-y-2 rounded-lg border p-4'>
            <div className='flex justify-between'>
              <div className='text-primary font-semibold'>Items</div>
              <div>{formatCurrency(cart.itemsPrice)}</div>
            </div>

            <div className='flex justify-between'>
              <div className='text-primary font-semibold'>Tax</div>
              <div>{formatCurrency(cart.taxPrice)}</div>
            </div>

            <div className='flex justify-between'>
              <div className='text-primary font-semibold'> Shipping</div>
              <div>{formatCurrency(cart.shippingPrice)}</div>
            </div>

            <div className='flex justify-between'>
              <div className='text-primary font-semibold'>Total</div>
              <div>{formatCurrency(cart.totalPrice)}</div>
            </div>

            <CreateOrderButton />
          </div>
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
          PLACE ORDER
        </Title>

        <CheckoutSteps current={3} />

        {renderGrid()}
      </PageContainer>
    </Page>
  )
}

export default CreateOrderPage
