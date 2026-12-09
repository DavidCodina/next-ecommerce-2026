import { z } from 'zod'
import { ROLES } from './constants'

const atLeastOneField = (data: Record<string, unknown>) => {
  return Object.values(data).some((value) => value !== undefined)
}

const AT_LEAST_ONE_FIELD_ERROR = { error: 'At least one field must be provided' }

/* ======================

====================== */

export const UUIDSchema = z.uuid()

/* ======================

====================== */

export const NonNegativeIntegerSchema = z.number().int().nonnegative()

/* ======================

====================== */
// This is used for values like Product stock.
// Assuming the value comes from a standard <input type="number">,
// the value will be a string and not a number.
// The value is required, can only contain digits, must be '0' or some
// integer with no leading zeros. Then evaluate it as  a number (do not transform the actual value).
// It must be a number, an integer and >= 0.

export const NonNegativeIntegerStringSchema = z
  .string()
  .trim()
  .min(1, { abort: true, error: 'Required' })
  // Note: if you're using a normal <input type="number" />,
  // values like 1e1 (i.e., 10) would still pass, but I want to ensure it doesn't.
  .regex(/^\d+$/, {
    abort: true,
    error: 'The value should only contain numeric digits'
  })
  // This transcends and includes the previous regex, but is separated
  // to explicitly call out leading zeros, while still accepting a single 0.
  .regex(/^(0|[1-9]\d*)$/, {
    abort: true,
    error: 'No leading zeros'
  })

  // This is mostly redundant, but I still feel better validating against the actual number
  .refine((value) => {
    const valueAsNumber = Number(value)
    const isValidNumber = typeof valueAsNumber === 'number' && !Number.isNaN(valueAsNumber) && valueAsNumber >= 0
    if (!isValidNumber) return false
    return true
  }, 'Invalid number')

/* ======================

====================== */
// Todo: Since this is function is crucial to the eCommerce application, add several unit tests for this.

// CurrencySchema intentionally allows values like '0', '0.0', '0.00'.
// This allows shipping, tax, and even price to be '0.00' (e.g., promotional gifts).
export const CurrencySchema = z
  .string()
  .trim()
  .min(1, { message: 'Required', abort: true })

  .regex(/^(\d+(\.\d{1,2})?|\.\d{1,2})$/, {
    abort: true,
    error: 'The value must be 0 or greater with no more than two decimal places'
  })

  .regex(/^(?:0|[1-9]\d*)?(\.\d{1,2})?$/, {
    abort: true,
    error: 'The value must not have leading zeros'
  })

  .refine((value) => {
    // This should match what's in the Prisma schema: price Decimal @default(0) @db.Decimal(11, 2)
    const max = 999999999.99
    const valueAsNumber = Number(value)
    const isValidNumber =
      typeof valueAsNumber === 'number' && !Number.isNaN(valueAsNumber) && valueAsNumber >= 0 && valueAsNumber <= max

    if (!isValidNumber) return false

    return true
  }, 'The value must be >= 0, and <= 999999999.99')

  // Normalize last, after everything has been validated.
  // .5 -> '0.50', 0.5 -> '0.50', 12 -> '12.00'
  // Note: 99% of the time using .transform() is a bad idea that leads
  // to complications somewhere. However, if you're not actually changing
  // the type, then it's okay.
  .transform((value) => Number(value).toFixed(2))

/* ======================

====================== */
// Used by addItemToCart, removeItemFromCart, etc.

export const CartItemSchema = z.object({
  productId: z.uuid('productId is required'), // z.string().min(1, 'Product is required'),
  name: z.string().min(1, 'name is required'),
  slug: z.string().min(1, 'slug is required'),
  qty: z.number().int().nonnegative('qty must be zero or greater'),
  image: z.string().min(1, 'image is required'),
  price: CurrencySchema
})

/* ======================

====================== */
// Used by createProduct() server action.
// Note how this is the source of truth for what createProduct's DB call expects.
// Nonetheless, we are still able to use CreateProductSchema to derive client-side
// form schemas, update schemas, etc. This is the way.

export const CreateProductSchema = z.object({
  name: z.string().min(3, 'Name must be at least 3 characters'),
  slug: z.string().min(3, 'Slug must be at least 3 characters'),
  category: z.string().min(3, 'Category must be at least 3 characters'),
  brand: z.string().min(3, 'Brand must be at least 3 characters'),
  description: z.string().min(3, 'Description must be at least 3 characters'),

  // # This might be a mistake.
  // # For example, stock can potentially go negative in
  // # src/app/api/webhooks/stripe/updateOrderToPaid prisma.$transaction().
  // # That said, when we're creating a product, it's unlikely that we would
  // # create it with negative stock. On the other hand, we should be able to
  // # update a product to have negative stock.
  stock: NonNegativeIntegerSchema,
  ///////////////////////////////////////////////////////////////////////////
  //
  // We could set the max images here:
  //
  //   .max(3, "Product can't exceed three images.")
  //
  // However, in practice image uploads are performed on the client prior to
  // calling the createProduct server action. Consequently, if you blocked
  // the product creation at this point because there are too many images,
  // you'd simply succeed in having created orphaned images in the UploadThing
  // storage.
  //
  // A better approach is to set image limits on the client form validation
  // (i.e., below). Additionally, you can set the config in app/api/uploadthing/core.ts
  //
  //   image: {
  //     maxFileSize: '4MB',
  //     maxFileCount: 3
  //   }
  //
  ///////////////////////////////////////////////////////////////////////////
  images: z.array(z.string()).min(1, 'Product must have at least one image'),
  isFeatured: z.boolean(),
  banner: z.string().nullable(),
  price: CurrencySchema
})

/* ======================

====================== */
// Used by CreateProductForm client component.

export const CreateProductFormSchema = CreateProductSchema.extend({
  // DO NOT call .transform(Number). Instead, just do it
  // manually in the handleSubmit when packaging the data:
  //
  //   const createProductInput: CreateProductSchemaInput = { stock: Number(zodData.stock), ... }
  stock: NonNegativeIntegerStringSchema

  ///////////////////////////////////////////////////////////////////////////
  //
  // Technically, chaining .max(3) here won't make any difference either because
  // the call to productImageUploader.startUpload()  in CreateProductForm happens
  // before Zod validation. What REALLY matters is setting the maxFileCount: 3 in
  // app/api/uploadthing/core.ts
  //
  // images: z
  //   .array(z.string())
  //   .min(1, 'Product must have at least one image')
  //   .max(3, "Product can't exceed three images.")
  //
  ///////////////////////////////////////////////////////////////////////////
})

/* ======================

====================== */
// Used by updateProduct() server action.

// # For example, stock can potentially go negative in
// # src/app/api/webhooks/stripe/updateOrderToPaid prisma.$transaction().
// # That said, when we're creating a product, it's unlikely that we would
// # create it with negative stock. On the other hand, we should be able to
// # update a product to have negative stock.
export const UpdateProductSchema = CreateProductSchema.partial().refine(atLeastOneField, AT_LEAST_ONE_FIELD_ERROR)

/* ======================

====================== */
// Used by UpdateProductForm client component.

// # For example, stock can potentially go negative in
// # src/app/api/webhooks/stripe/updateOrderToPaid prisma.$transaction().
// # That said, when we're creating a product, it's unlikely that we would
// # create it with negative stock. On the other hand, we should be able to
// # update a product to have negative stock.

export const UpdateProductFormSchema = CreateProductFormSchema.partial().refine(
  atLeastOneField,
  AT_LEAST_ONE_FIELD_ERROR
)

/* ======================

====================== */

export const AdminUpdateUserSchema = z
  .object({
    name: z.string().min(3, 'Name must be at leaast 3 characters').optional(),
    role: z.enum(ROLES, { error: "Role must be either 'USER' or 'ADMIN'" }).optional()
    // email: z.string().min(3, 'Email must be at least 3 characters').optional()
  })
  .refine(atLeastOneField, AT_LEAST_ONE_FIELD_ERROR)

/* ======================

====================== */

// This is used by src/app/(root)/admin/users/[id]/UpdateUserForm/index.tsx
export const AdminUpdateUserFormSchema = AdminUpdateUserSchema.required()

/* ======================

====================== */
// Schema for signing users in

// ! export const _signInFormSchema = z.object({
// !   email: z.string().email('Invalid email address'),
// !   password: z.string().min(6, 'Password must be at least 6 characters')
// ! })

/* ======================

====================== */
// Schema for signing up a user

// ! export const _signUpFormSchema = z
// !   .object({
// !     name: z.string().min(3, 'Name must be at least 3 characters'),
// !     email: z.string().email('Invalid email address'),
// !     password: z.string().min(6, 'Password must be at least 6 characters'),
// !     confirmPassword: z.string().min(6, 'Confirm password must be at least 6 characters')
// !   })
// !   .refine((data) => data.password === data.confirmPassword, {
// !     message: "Passwords don't match",
// !     path: ['confirmPassword']
// !   })

/* ======================

====================== */
// https://www.udemy.com/course/nextjs-ecommerce-course/learn/lecture/47560423#overview

// ! export const _cartItemSchema = z.object({
// !   productId: z.string().min(1, 'Product is required'),
// !   name: z.string().min(1, 'Name is required'),
// !   slug: z.string().min(1, 'Slug is required'),
// !   qty: z.number().int().nonnegative('Quantity must be a positive number'),
// !   image: z.string().min(1, 'Image is required'),
// !   price: currency
// ! })

/* ======================

====================== */

// ! export const _insertCartSchema = z.object({
// !   items: z.array(_cartItemSchema),
// !   itemsPrice: currency,
// !   totalPrice: currency,
// !   shippingPrice: currency,
// !   taxPrice: currency,
// !   sessionCartId: z.string().min(1, 'Session cart id is required'),
// !   userId: z.string().optional().nullable()
// ! })

/* ======================

====================== */

// ! export const _shippingAddressSchema = z.object({
// !   fullName: z.string().min(3, 'Name must be at least 3 characters'),
// !   streetAddress: z.string().min(3, 'Address must be at least 3 characters'),
// !   city: z.string().min(3, 'City must be at least 3 characters'),
// !   postalCode: z.string().min(3, 'Postal code must be at least 3 characters'),
// !   country: z.string().min(3, 'Country must be at least 3 characters'),
// !   lat: z.number().optional(),
// !   lng: z.number().optional()
// ! })

/* ======================

====================== */
// Schema for payment method

// I'm not doing this anymore.
// I'm doing this instead:

// export const PaymentMethodSchema = z.object({
//   paymentMethod: z
//     .string()
//     .min(1, 'Payment method required.')
//     .refine((value) => PAYMENT_METHODS.includes(value), {
//       message: 'Invalid payment method.'
//     })
// })

// ! export const _paymentMethodSchema = z
// !   .object({
// !     type: z.string().min(1, 'Payment method is required')
// !   })
// !   .refine((data) => PAYMENT_METHODS.includes(data.type), {
// !     path: ['type'],
// !     message: 'Invalid payment method'
// !   })

/* ======================

====================== */
// Schema for inserting an order item

export const _insertOrderItemSchema = z.object({
  productId: z.string(),
  slug: z.string(),
  image: z.string(),
  name: z.string(),
  price: CurrencySchema,
  qty: z.number()
})

/* ======================

====================== */
// Schema for the PayPal paymentResult

export const _paymentResultSchema = z.object({
  id: z.string(),
  status: z.string(),
  emailAddress: z.string(),
  pricePaid: z.string()
})

/* ======================

====================== */
// Schema for inserting order

// ! export const _insertOrderSchema = z.object({
// !   userId: z.string().min(1, 'User is required'),
// !   itemsPrice: currency,
// !   shippingPrice: currency,
// !   taxPrice: currency,
// !   totalPrice: currency,
// !   paymentMethod: z.string().refine((data) => PAYMENT_METHODS.includes(data), {
// !     message: 'Invalid payment method'
// !   }),
// !   shippingAddress: _shippingAddressSchema
// ! })

/* ======================

====================== */
// Schema for updating the user profile

export const _updateProfileSchema = z.object({
  name: z.string().min(3, 'Name must be at leaast 3 characters'),
  email: z.string().min(3, 'Email must be at leaast 3 characters')
})

/* ======================

====================== */
// Schema to update users

export const _updateUserSchema = _updateProfileSchema.extend({
  id: z.string().min(1, 'ID is required'),
  role: z.string().min(1, 'Role is required')
})

/* ======================
 
====================== */
// ! When you go to use this,there's one thing I don't like here.
// ! He's using coerce. That's a bad pattern. Instead, the schema should
// ! represent exactly what's expected.

export const CreateReviewSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters'),
  description: z.string().min(3, 'Description must be at least 3 characters'),
  productId: z.string().min(1, 'Product is required'),
  userId: z.string().min(1, 'User is required'),
  // !  rating: z.coerce.number().int().min(1, 'Rating must be at least 1').max(5, 'Rating must be at most 5')
  rating: z.number().int().min(1, 'Rating must be at least 1').max(5, 'Rating must be at most 5')
})

export const CreateReviewFormSchema = CreateReviewSchema.extend({
  rating: z.string().min(1, 'A Rating is required') // # Here we can refine and evaluate as a number.
})
