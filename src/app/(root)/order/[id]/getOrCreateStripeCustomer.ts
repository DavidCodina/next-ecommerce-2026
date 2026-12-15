import 'server-only'
import { prisma } from '@/lib/db/prisma'

import Stripe from 'stripe'

// import { codes, serializeData } from '@/utils'
// import { getServerSession } from '@/server-utils'

type GetOrCreateStripeCustomerInput = {
  stripe: Stripe
  user: { id: string; name: string; email: string; stripeCustomerId?: string | null }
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
// However, we don't want to create a new customer every time.
// To avoid this, we save the stripeCustomerId to the user in the DB.
// Then either return the existing user.stripeCustomerId, or create a new
// stripe customer and update the user in the database.
//
///////////////////////////////////////////////////////////////////////////

/** Creates a stripe customer if user.stripeCustomerId not found. Returns the id - NOT the full customer object. */
export const getOrCreateStripeCustomer = async ({ stripe, user }: GetOrCreateStripeCustomerInput) => {
  if (user.stripeCustomerId) {
    return user.stripeCustomerId
  }

  // # Do we need try/catch here?

  const customer = await stripe.customers.create(
    {
      name: user.name,
      email: user.email,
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
