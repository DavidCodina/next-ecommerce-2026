import {
  Body,
  Column,
  Container,
  Head,
  Heading,
  Html,
  Img,
  Preview,
  Row,
  Section,
  Tailwind,
  Text
} from '@react-email/components'

import { formatCurrency } from '@/utils'
import { AugmentedOrder } from './types'

/* ======================

====================== */

const dateFormatter = new Intl.DateTimeFormat('en', { dateStyle: 'medium' })

type PurchaseReceiptEmailProps = {
  order: AugmentedOrder
}

const order: any = {
  id: 'abc123',
  createdAt: '2026-12-11 19:01:37.753',
  totalPrice: '123.45',
  orderItems: [
    {
      productId: '1',
      slug: 'mock-item-1',
      image: '/images/image-not-available.png',
      name: 'Mock Item 1',
      price: '123.45',
      qty: 1
    }
  ]
}

/* ========================================================================

======================================================================== */

function PurchaseReceiptEmail(/* { order }: PurchaseReceiptEmailProps */) {
  /* ======================
  
  ====================== */

  const renderSection1 = () => {
    return (
      <Section>
        <Row>
          <Column>
            <Text className='mr-4 mb-0 text-nowrap whitespace-nowrap text-gray-500'>Order ID</Text>
            <Text className='mt-0 mr-4'>{order.id}</Text>
          </Column>

          <Column>
            <Text className='mr-4 mb-0 text-nowrap whitespace-nowrap text-gray-500'>Purchase Date</Text>
            <Text className='mt-0 mr-4'>{dateFormatter.format(new Date(order.createdAt))}</Text>
          </Column>

          <Column>
            <Text className='mr-4 mb-0 text-nowrap whitespace-nowrap text-gray-500'>Price Paid</Text>
            <Text className='mt-0 mr-4'>{formatCurrency(order.totalPrice)}</Text>
          </Column>
        </Row>
      </Section>
    )
  }

  /* ======================
  
  ====================== */

  const renderSection2 = () => {
    return (
      <Section className='my-4 rounded-lg border border-solid border-gray-500 p-4 md:p-6'>
        {order.orderItems.map((item: any) => (
          <Row key={item.productId} className='mt-8'>
            <Column className='w-20 bg-blue-200'>
              <Img
                width='80'
                alt={item.name}
                className='rounded'
                src={item.image.startsWith('/') ? `${process.env.NEXT_PUBLIC_SERVER_URL}${item.image}` : item.image}
              />
            </Column>

            <Column className='align-top'>
              {item.name} x {item.qty}
            </Column>
            <Column align='right' className='align-top'>
              {formatCurrency(item.price)}
            </Column>
          </Row>
        ))}
        {[
          { name: 'Items', price: order.itemsPrice },
          { name: 'Tax', price: order.taxPrice },
          { name: 'Shipping', price: order.shippingPrice },
          { name: 'Total', price: order.totalPrice }
        ].map(({ name, price }) => (
          <Row key={name} className='py-1'>
            <Column align='right'>{name}: </Column>
            <Column align='right' width={70} className='align-top'>
              <Text className='m-0'>{formatCurrency(price)}</Text>
            </Column>
          </Row>
        ))}
      </Section>
    )
  }

  /* ======================
          return
  ====================== */

  return (
    <>
      <Html>
        <Preview>View Order Receipt</Preview>
        <Tailwind>
          <Head />
          <Body className='bg-white font-sans'>
            <Container className='max-w-xl'>
              <Heading>Purchase Receipt</Heading>
              {renderSection1()}
              {renderSection2()}
            </Container>
          </Body>
        </Tailwind>
      </Html>
    </>
  )
}

export default PurchaseReceiptEmail
