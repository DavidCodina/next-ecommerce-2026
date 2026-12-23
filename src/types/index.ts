import { z } from 'zod'
import { auth } from '@/lib/auth'
import { SUPPORTED_OAUTH_PROVIDERS } from '@/lib/constants'
import { codes } from '@/utils'

import {
  CreateProductSchema,
  CreateProductFormSchema,
  UpdateProductSchema,
  UpdateProductFormSchema,
  CreateReviewSchema,
  CreateReviewFormSchema
} from '../lib/validators'

export type Code = (typeof codes)[keyof typeof codes]

export type ResBody<DataType> = {
  code?: Code
  data: DataType
  errors?: Record<string, string> | null
  message: string
  success: boolean
  // Adding this makes the type more flexible, while still being informative. That
  // said, if you need additional properties, it's MUCH safer to write a custom type.
  // [key: string]: any
}

export type ResponsePromise<T = unknown> = Promise<ResBody<T>>

///////////////////////////////////////////////////////////////////////////
//
// better-auth exports their own User and Session, but
// they're the default versions (i.e., not inferred):
//
//  import { User, Session } from 'better-auth'
//
// Coding in Flow tutorial does something similar at 38:40.
// Kind of confusing that there's a session.session
// What could go wrong?
//
///////////////////////////////////////////////////////////////////////////

export type InferredSession = typeof auth.$Infer.Session
export type Session = InferredSession['session']

type InferredUser = InferredSession['user']

export type UserAddress = {
  fullName: string
  streetAddress: string
  city: string
  postalCode: string
  country: string
}

export type ShippingAddress = UserAddress

// # Update normal Next.js template (minus address)
export type User = Omit<InferredUser, 'createdAt' | 'updatedAt' | 'address'> & {
  address?: UserAddress | null
  createdAt: string
  updatedAt: string
}

export type SupportedOAuthProvider = (typeof SUPPORTED_OAUTH_PROVIDERS)[number]

///////////////////////////////////////////////////////////////////////////
//
// ⚠️ Brad uses Zod schemas to infer all or part of the type
// I'm not a fan of this approach at all!
//
//   export type Product = z.infer<typeof insertProductSchema> & {
//     id: string
//     rating: string
//     numReviews: number
//     createdAt: Date // ❌ Wrong!
//   }
//
// First off, it's not immediately evident what the type is because it's
// abstracted. Second, it creates a dependency on Zod. Third, you have to
// amend the Zod inference by adding/omitting various properties. Instead,
// all types should be defined manually and reflect the actual database
// value AFTER BEING SERIALIZED!
//
// In regard to the last point, Prisma maps the Decimal type to PostgreSQL's numeric type.
// Conversely, when you actually check the type of the data in Typescript, it's a string.
// This all gets kind of confusing. That said, taking Zod type inference out of the equation
// helps to keep things simple.
//
// If you're uncertain what a particular Prisma type serialized to, consult with docs or AI.
// Also, you can actually get a type inferred from the associated Prisma model:
//
//   import { Prisma } from '@/generated/prisma'
//   export type Product = Prisma.ProductGetPayload<{}>;
//
// Or
//
//   import type { Product } from '@/generated/prisma/client'
//
// Unfortunately, Prisma's types are generated before applying $extends, which
// means they won't accurately reflect any transformations executed in src/db/prisma.ts.
//
//   Conversion of type 'number' to type 'Decimal' may be a mistake because neither type sufficiently overlaps with the other.
//   const price = 1 as Product['price']
//
// You would have to make those changes here manually.
//
//   type BaseProduct = Prisma.ProductGetPayload<{}>;
//
//   type TransformedProduct = Omit<BaseProduct, 'price' | 'rating' | 'createdAt'> & {
//     price: string;
//     rating: string;
//     createdAt: string;
//   }
//
///////////////////////////////////////////////////////////////////////////

export type Product = {
  id: string
  name: string
  slug: string
  category: string
  images: string[]
  brand: string
  description: string
  stock: number
  price: string // Serialized Decimal becomes a string
  rating: string // Serialized Decimal becomes a string
  numReviews: number
  isFeatured: boolean
  banner: string | null
  createdAt: string // Serialized DateTime becomes a string (ISO 8601 format)
  updatedAt: string
}

// Prefer z.input over z.infer. The latter can drift if there's any .transform() calls.
export type CreateProductSchemaInput = z.input<typeof CreateProductSchema>
export type CreateProductFormSchemaInput = z.input<typeof CreateProductFormSchema>

export type UpdateProductSchemaInput = z.input<typeof UpdateProductSchema>
export type UpdateProductFormSchemaInput = z.input<typeof UpdateProductFormSchema>

export type CartItem = {
  productId: string
  name: string
  slug: string
  qty: number
  image: string
  price: string
}

export type Cart = {
  id: string
  sessionCartId: string
  items: CartItem[]
  itemsPrice: string
  totalPrice: string
  shippingPrice: string
  taxPrice: string
  createdAt: string
  updatedAt: string
  userId?: string | null
  user?: User
}

export type SafeCart = Omit<Cart, 'sessionCartId'>

export type OrderItem = {
  orderId: string
  productId: string
  slug: string
  image: string
  name: string
  price: string
  qty: number
}

/** The part of the order record that in indicates the status of the payment. */
export type PaymentStatus = {
  id: string
  ///////////////////////////////////////////////////////////////////////////
  //
  //  It's tempting to narrow the type to: 'CREATED' | 'PENDING' | 'COMPLETED' | 'FAILED',
  // rather than using string. However, in the approvePayPalOrder() server action we set
  // it based on the value of captureData.status:
  //
  //   status: captureData.status
  //
  // Technically, the status from PayPal can be any of the following:
  //
  //   type PAYPAL_STATUS = "CREATED" | "SAVED" | "APPROVED" | "VOIDED" | "COMPLETED" | "PAYER_ACTION_REQUIRED" | undefined
  //
  // Consequently, it's better to keep it loosely typed. However, as a hint to developers
  // we can do this:
  //
  //    status: 'CREATED' | 'PENDING' | 'COMPLETED' | 'FAILED' | 'CANCELED' | 'REFUNDED' | string
  //
  // Note: 'PENDING' is used in the case of Stripe with delayed payment methods such that:
  //
  //   session.payment_status === 'unpaid' && event.type !== 'checkout.session.async_payment_failed'
  //
  ///////////////////////////////////////////////////////////////////////////
  status: 'CREATED' | 'PENDING' | 'COMPLETED' | 'FAILED' | 'CANCELED' | 'REFUNDED' | string
  emailAddress: string
  pricePaid: string
  /** An empty string or an ISO string. This is used as the flag everywhere to determine if the order had been paid.
   * However, if/when refunds and cancellations are implemented, one will also need to check against the paymentStatus.status.
   */
  paidAt: string
}

export type Order = {
  id: string
  userId: string
  shippingAddress: ShippingAddress

  stripeCheckoutSessionId: string | null
  paymentMethod: string
  paymentStatus: PaymentStatus
  itemsPrice: string
  shippingPrice: string
  taxPrice: string
  totalPrice: string
  isDelivered: boolean
  deliveredAt: string | null

  createdAt: string
  updatedAt: string
  // This is only included when we tell Prisma to include it.
  user?: User
  // This is only included when we tell Prisma to include it.
  orderItems?: OrderItem[]
}

export type Review = {
  id: string
  userId: string
  productId: string
  rating: number
  title: string
  description: string
  isVerifiedPurchase: boolean
  createdAt: string
  updatedAt: string
}

export type CreateReviewSchemaInput = z.input<typeof CreateReviewSchema>
export type CreateReviewFormSchemaInput = z.input<typeof CreateReviewFormSchema>
