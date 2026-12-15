import 'server-only'
import { prisma } from '@/lib/db/prisma'
import Stripe from 'stripe'

type GetOrCreateStripeCustomerInput = {
  stripe: Stripe
  userId: string
}

/* ========================================================================

======================================================================== */
///////////////////////////////////////////////////////////////////////////
//
// Since the checkout flow currently necessitates that the user be authenticated
// prior to making a purchase, it also makes sense to include customer info in
// the stripeCheckoutSession. WDS does the here at -25:20:
//
//   https://master.dev/tutorials/webdevsimplified/stripe-basic-setup/
//
// However, we don't want to create a new customer EVERY time.
// To avoid this, we save the stripeCustomerId to the user record in the DB.
// Then either return the existing user.stripeCustomerId, or create a new
// stripe customer and update the user in the database.
//
///////////////////////////////////////////////////////////////////////////

/** Creates a stripe customer if user.stripeCustomerId not found. Returns the id - NOT the full customer object. */
export const getOrCreateStripeCustomer = async ({ stripe, userId }: GetOrCreateStripeCustomerInput) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, stripeCustomerId: true }
  })

  if (!user) {
    throw new Error(`Cannot create Stripe customer: user ${userId} not found`)
  }

  if (user.stripeCustomerId && typeof user.stripeCustomerId === 'string') {
    return user.stripeCustomerId
  }

  const customer = await stripe.customers.create(
    {
      name: user.name,
      email: user.email,
      // This matters because user.name and user.email
      // could change, but user.id is always stable.
      metadata: { userId: user.id }
    },
    // Guards against duplicates from double-renders / concurrent requests
    { idempotencyKey: `customer-create-${user.id}` }
  )

  await prisma.user.update({
    where: { id: user.id },
    data: { stripeCustomerId: customer.id }
  })

  return customer.id
}
