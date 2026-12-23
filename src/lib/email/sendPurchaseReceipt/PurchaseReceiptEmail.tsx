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

// Using NEXT_PUBLIC_SERVER_URL depends on the normal Next.js
// app also running (i.e., running on localhost:3000.
const NEXT_PUBLIC_SERVER_URL = process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'

/* ======================

====================== */

const dateFormatter = new Intl.DateTimeFormat('en', { dateStyle: 'medium' })

const textHighlightClass = 'text-green-500'

/* ======================

====================== */

type PurchaseReceiptEmailProps = {
  order: AugmentedOrder
}

PurchaseReceiptEmail.PreviewProps = {
  order: {
    id: '1',
    userId: '123',
    user: {
      name: 'David Codina',
      email: 'david@example.com'
    },
    paymentMethod: 'Stripe',
    stripeCheckoutSessionId: null,
    shippingAddress: {
      fullName: 'David Codina',
      streetAddress: '123 Main st',
      city: 'Bellevue',
      postalCode: '98004',
      country: 'US'
    },
    createdAt: '2026-12-11 19:01:37.753',
    updatedAt: '2026-12-11 19:01:37.753',
    totalPrice: '120.00',
    taxPrice: '10',
    shippingPrice: '10',
    itemsPrice: '100.00',
    orderItems: [
      {
        name: "ACME Men's Work Shirt",
        orderId: '111',
        productId: '1',
        slug: 'acme-mens-work-shirt',
        image: '/images/image-not-available.png',
        price: '50.00',
        qty: 1
      },
      {
        name: "ACME Men's Work Shoes",
        orderId: '222',
        productId: '2',
        slug: 'acme-mens-work-shoes',
        image: '/images/image-not-available.png',
        price: '50.00',
        qty: 1
      }
    ],

    isDelivered: true,
    deliveredAt: '2026-12-11 19:01:37.753',
    paymentStatus: {
      id: '123',
      status: 'COMPLETED',
      pricePaid: '120.00',
      paidAt: '2026-12-11 19:01:37.753',
      emailAddress: 'test@example.com'
    }
  }
} satisfies PurchaseReceiptEmailProps

/* ========================================================================

======================================================================== */
///////////////////////////////////////////////////////////////////////////
//
// ⚠️ This must be a default export for it to work with the preview CLI:
//
//   npx react-email dev --dir src/lib/email --port 3001
//
// Note: The preview server's web app lives in @react-email/ui, which is why
// we also need that package in devDependencies.
//
///////////////////////////////////////////////////////////////////////////

export default function PurchaseReceiptEmail({ order }: PurchaseReceiptEmailProps) {
  /* ======================
  
  ====================== */

  const renderSection1 = () => {
    return (
      <Section>
        <Row>
          <Column className=''>
            <Text className={`m-0 font-medium text-nowrap whitespace-nowrap ${textHighlightClass}`}>Order ID</Text>
            <Text className='m-0'>{order.id}</Text>
          </Column>

          <Column className=''>
            <Text className={`m-0 font-medium text-nowrap whitespace-nowrap ${textHighlightClass}`}>Purchase Date</Text>
            <Text className='m-0'>{dateFormatter.format(new Date(order.createdAt))}</Text>
          </Column>

          <Column align='right'>
            <Text className={`m-0 font-medium text-nowrap whitespace-nowrap ${textHighlightClass}`}>Price Paid</Text>
            <Text className='m-0'>{formatCurrency(order.totalPrice)}</Text>
          </Column>
        </Row>
      </Section>
    )
  }

  /* ======================
  
  ====================== */

  const renderSection2 = () => {
    return (
      <Section className='my-4 rounded-lg border border-neutral-500/50 p-4'>
        {order.orderItems.map((item) => (
          <Row key={item.productId} className='mb-4'>
            <Column className='w-20'>
              <Img
                width='80'
                alt={item.name}
                className='rounded border border-neutral-500/50'

                src={item.image.startsWith('/') ? `${NEXT_PUBLIC_SERVER_URL}${item.image}` : item.image}
              />
            </Column>

            <Column className='w-full px-4 align-top'>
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
        ].map(({ name, price }, index) => {
          const addBottomMargin = index !== 3
          return (
            <Row key={name} className={`${addBottomMargin && 'mb-1'}`}>
              <Column align='right'>
                <Text className={`m-0 font-medium ${textHighlightClass}`}>{name}:</Text>
              </Column>

              <Column align='right' width={70} className='align-top'>
                <Text className='m-0'>{formatCurrency(price)}</Text>
              </Column>
            </Row>
          )
        })}
      </Section>
    )
  }

  /* ======================
          return
  ====================== */

  return (
    <>
      <Html>
        {/* <Preview> sets the preheader text: the short snippet email clients show next to the subject line in the inbox list. 
        It's not meant to be visible in the body of the email, which is why you don't see it in the preview pane.
        
        Gmail, Apple Mail, and Outlook all show the first bit of the email's text after the subject. Without <Preview>, 
        clients grab whatever text comes first in the body, which for your template would be "Purchase Receipt Order ID 1 Purchase Date..." and so on. 
        <Preview> lets you control that snippet instead.

        How It Works:
        
        It renders a hidden <div> at the top of the email, styled to be invisible. 
        
  
          <div style="display:none;overflow:hidden;line-height:1px;opacity:0;max-height:0;max-width:0">
            View Order Receipt
          </div>

        Email clients still read it for the inbox snippet, but it never appears when the email is opened. 
        It also pads the snippet with invisible whitespace characters so the client doesn't append body text after your preview. */}

        <Preview>View Order Receipt</Preview>
        <Tailwind>
          <Head />
          <Body className='bg-white font-sans'>
            <Container className='max-w-250'>
              <Heading className={`font-black uppercase ${textHighlightClass}`}>Purchase Receipt</Heading>
              {renderSection1()}
              {renderSection2()}
            </Container>
          </Body>
        </Tailwind>
      </Html>
    </>
  )
}
