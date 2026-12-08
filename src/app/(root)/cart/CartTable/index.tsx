'use client'

import { useTransition } from 'react'
import Link from 'next/link'
// ❌ import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { ArrowRight, Loader } from 'lucide-react'

import { Button, ImageWithFallback, Table, TableBody, TableHead, TableHeader, TableRow, TableCell } from '@/components'
import { formatCurrency } from '@/utils'
import { AddButton } from './AddButton'
import { RemoveButton } from './RemoveButton'
import type { SafeCart } from '@/types'

type CartTableProps = { cart?: SafeCart }

/* ========================================================================

======================================================================== */

const CartTable = ({ cart }: CartTableProps) => {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  /* ======================
        renderCard()
  ====================== */

  const renderCard = () => {
    if (!cart) return null

    return (
      <div className='bg-card rounded-lg border p-4'>
        <div className='mb-4 flex justify-between font-medium'>
          <span>Subtotal ({cart.items.reduce((a, c) => a + c.qty, 0)}):</span>
          <span>{formatCurrency(cart.itemsPrice)}</span>
        </div>

        <Button
          className='w-full'
          disabled={isPending}
          onClick={() => startTransition(() => router.push('/shipping-address'))}
          size='sm'
        >
          {isPending ? <Loader className='size-[1.25em] animate-spin' /> : <ArrowRight className='size-[1.25em]' />}{' '}
          Proceed to Checkout
        </Button>
      </div>
    )
  }

  /* ======================
       renderContent()
  ====================== */

  const renderContent = () => {
    if (!cart || cart.items.length === 0) {
      const cartMessage = Array.isArray(cart) && cart.items.length === 0 ? 'Cart is empty.' : 'No cart found.'

      return (
        <div>
          {cartMessage}{' '}
          <Link href='/' className='text-primary font-medium underline'>
            Go Shopping
          </Link>
        </div>
      )
    }

    return (
      <div className='flex flex-col flex-wrap gap-4 lg:flex-row'>
        <Table
          tableContainerClassName='w-auto flex-1 rounded-lg'
          // bordered
        >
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
                  <div className='flex w-fit items-center gap-2'>
                    <RemoveButton item={item} />
                    <span className='min-w-4 text-center'>{item.qty}</span>
                    <AddButton item={item} />
                  </div>
                </TableCell>

                <TableCell className='text-right'>{formatCurrency(item.price)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        {renderCard()}
      </div>
    )
  }

  /* ======================
          return 
  ====================== */

  return renderContent()
}

export default CartTable
