import 'dotenv/config'

import { PrismaClient /* , Prisma */ } from '@/generated/prisma/client'
import { PrismaNeon } from '@prisma/adapter-neon'
import type { CartItem, UserAddress, ShippingAddress, PaymentStatus } from '@/types'

const DATABASE_URL = process.env.DATABASE_URL

if (!DATABASE_URL) {
  throw new Error('DATABASE_URL must be set.')
}

const connectionString = DATABASE_URL

const adapter = new PrismaNeon({ connectionString })

/* ========================================================================

======================================================================== */
// Extends the PrismaClient with a custom result transformer to convert
// the price and rating fields to strings. Prisma’s schema (schema.prisma)
// itself doesn’t support defining computed transformations like converting
// decimals to strings. The database schema is purely declarative—it defines
// structure but doesn’t execute transformations.

// Gotcha: Brad did not include logic for preventing multiple PrismaClient instances.
// This is explicitly demonstrated in https://neon.tech/docs/guides/prisma

/* ======================

====================== */

const createExtendedPrismaClient = () => {
  ///////////////////////////////////////////////////////////////////////////
  //
  // ⚠️ Gotcha: Multiple PrismaClient instances created on mount in development mode.
  //
  // Even with the singleton pattern correctly implemented, you will see 2+
  // PrismaClient instances created on application mount (when you go to the app in browser).
  // Why does this happen? In a Next.js development environment there are multiple Node.js environments.
  // Next.js runs separate Node.js processes for:
  //
  //   - Your page components (browser/client rendering)
  //   - Your API routes
  //
  // Each process has its own memory space and its own global scope.
  // The global object in one process is completely separate from the global object in another process
  // The key insight is that in Next.js development mode, the singleton pattern works within each process
  // but not across different processes. Is this a problem? Having two PrismaClient instances
  // (one for API routes, one for pages) is generally not a problem. This is actually expected
  // behavior in Next.js development mode.
  //
  /////////////////////////
  //
  // ⚠️ Gotcha: new PrismaClient instance generated from within dynamic routes (e.g., '/tickets/123').
  // This behavior is somewhat expected due to how Next.js handles server components and dynamic route segments.
  // The reason is that Next.js may load and process dynamic route segments in separate server contexts or isolate
  // them during rendering, especially when route parameters change. This can create different JavaScript
  // environments where your globalThis doesn't persist between requests.
  //
  // The creation of new PrismaClient instances in this scenario is generally not a critical issue for several reasons:
  //
  //   1. Development vs. Production: This behavior is primarily noticeable in development due
  //      to hot reloading. In production, the server typically has longer-lived processes.
  //
  //   2. Ephemeral Nature: Yes, these PrismaClient instances are ephemeral. When Next.js finishes processing
  //      a request or when the Node.js event loop completes a cycle, unused connections will eventually be garbage collected.
  //
  //   3. Built-in Connection Management: Prisma Client has its own connection pooling mechanism that helps manage database connections efficiently.
  //
  ///////////////////////////////////////////////////////////////////////////

  if (process.env.NODE_ENV === 'development') {
    const time = new Date().toLocaleTimeString('en-US', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      fractionalSecondDigits: 3
    })

    console.log(`\n\nCreating new PrismaClient at ${time}\n\n`)
  }

  return new PrismaClient({
    ///////////////////////////////////////////////////////////////////////////
    //
    // Prisma's Global Omit
    //
    //   https://www.prisma.io/blog/introducing-global-omit-for-model-fields-in-prisma-orm-5-16-0
    //   https://www.prisma.io/docs/orm/prisma-client/queries/excluding-fields
    //   ByteGrad at 3:30 : https://www.youtube.com/watch?v=Sdd1ScMHzrI
    //
    // To get the password back you should be able to locally override with:
    //
    //   omit: { password: false }
    //
    //   Or:
    //
    //   select: { password: true }
    //
    // This is especially important in the auth.ts authorize() function, used for logging in
    // and/or any login() action you may have.
    //
    ///////////////////////////////////////////////////////////////////////////

    //# omit: { user: { password: true } },

    ///////////////////////////////////////////////////////////////////////////
    //
    // ⚠️ Make sure to include: previewFeatures = ["driverAdapters"] in the schema.prisma file.
    // Then rerun `npx prisma generate`. Otherwise, you'l get an error here:
    //
    //   Object literal may only specify known properties, and 'adapter' does not exist
    //   in type 'Subset<PrismaClientOptions, PrismaClientOptions>'.
    //
    // https://www.prisma.io/docs/orm/overview/databases/database-drivers#driver-adapters
    //
    ///////////////////////////////////////////////////////////////////////////
    adapter: adapter
  }).$extends({
    // How To Build a Prisma Client Extension: https://www.youtube.com/watch?v=j5LU6q38E-c
    // While using $allModels is a valid approach, the video points out at 4:00 that you're
    // sacrificing some type safety. When you use the generic $allModels approach, the runtime
    // transformation happens, but the TypeScript types remain based on the original Prisma schema.
    // ❌ model: { $allModels: {} },

    result: {
      user: {
        role: {
          // needs is a dependency declaration. It tells Prisma which real database columns your computed
          // field requires in order to be calculated.
          needs: { role: true }, // "to compute me, I need the role column"
          compute(user) {
            return user.role.toString()
          }
        },

        address: {
          needs: { address: true },
          ///////////////////////////////////////////////////////////////////////////
          //
          // This doesn't change the actual value type of address.
          // Instead it assert a specific type of UserAddress | null.
          // If you don't do this, then they'll often be a disconnect between
          // Prisma's inferred value of:
          //
          //   address: JsonValue;
          //
          // and our explicit typed value of:
          //
          //   address?: ShippingAddress | null
          //
          // Note: When address is derived directly from session.user.address the type
          // will still be Record<string, any> | null | undefined
          //
          ///////////////////////////////////////////////////////////////////////////
          compute(user) {
            return user.address as UserAddress | null
          }
        },

        ///////////////////////////////////////////////////////////////////////////
        //
        // Technically, you can pass a Date across the server/client boundary, and
        // it will automatically be seriaized into a string. Thus unlike Decimal, JSON knows how
        // to convert this value. However, it's still a good idea to explicitly transform the value
        // here so that there is fidelity between the manually created Typescript types and the inferred type
        // from Prisma. The tradeoff is that if we ever need to use createdAt on the server, prior to
        // sending it to the client, we will need to remember that it's actually an ISO 8601 string.
        //
        ///////////////////////////////////////////////////////////////////////////

        createdAt: {
          needs: { createdAt: true },
          compute(user) {
            ///////////////////////////////////////////////////////////////////////////
            //
            // Use toISOString(), not toString(), when serializing Dates.
            // Date.prototype.toString() produces a locale- and server-time-zone-dependent
            // string (e.g. "Mon Nov 16 2026 11:38:20 GMT-0700 (Mountain Standard Time)")
            // that changes depending on where the server runs and isn't a guaranteed-parseable
            // format. toISOString() always returns UTC in ISO 8601 (e.g. "2026-11-16T18:38:20.000Z"),
            // which is unambiguous, sorts correctly as a string, and round-trips safely
            // through new Date(str) on the client.
            //
            ///////////////////////////////////////////////////////////////////////////
            return new Date(user.createdAt).toISOString()
          }
        },
        updatedAt: {
          needs: { updatedAt: true },
          compute(user) {
            return new Date(user.updatedAt).toISOString()
          }
        }
      },
      product: {
        price: {
          needs: { price: true },
          compute(product) {
            return product.price.toString()
          }
        },

        rating: {
          needs: { rating: true },
          compute(product) {
            return product.rating.toString()
          }
        },

        ///////////////////////////////////////////////////////////////////////////
        //
        // Following Brad's preemptive serialization approach, I also changed createdAt
        // into a string. Technically, you can pass a Date across the server/client boundary, and
        // it will automatically be seriaized into a string. Thus unlike Decimal, JSON knows how
        // to convert this value. However, it's still a good idea to explicitly tranform the value
        // here so that there is fidelity between the Typescript Product type and the inferred type
        // from Prisma. The tradeoff is that if we ever need to use createdAt on the server, prior to
        // sending it to the client, we will need to remember that it's actually an ISO 8601 string.
        //
        ///////////////////////////////////////////////////////////////////////////
        createdAt: {
          needs: { createdAt: true },
          compute(product) {
            return product.createdAt.toISOString()
          }
        },

        updatedAt: {
          needs: { updatedAt: true },
          compute(product) {
            return product.updatedAt.toISOString()
          }
        }
      },
      cart: {
        // Prevent items from being inferred as JsonValue[].
        items: {
          needs: { items: true },
          compute(cart) {
            return cart.items as CartItem[]
          }
        },
        itemsPrice: {
          needs: { itemsPrice: true },
          compute(cart) {
            return cart.itemsPrice.toString()
          }
        },
        shippingPrice: {
          needs: { shippingPrice: true },
          compute(cart) {
            return cart.shippingPrice.toString()
          }
        },
        taxPrice: {
          needs: { taxPrice: true },
          compute(cart) {
            return cart.taxPrice.toString()
          }
        },
        totalPrice: {
          needs: { totalPrice: true },
          compute(cart) {
            return cart.totalPrice.toString()
          }
        },
        createdAt: {
          needs: { createdAt: true },
          compute(cart) {
            return cart.createdAt.toISOString()
          }
        },
        updatedAt: {
          needs: { updatedAt: true },
          compute(cart) {
            return cart.updatedAt.toISOString()
          }
        }
      },

      order: {
        shippingAddress: {
          needs: { shippingAddress: true },
          compute(order) {
            return order.shippingAddress as ShippingAddress | null
          }
        },

        paymentStatus: {
          needs: { paymentStatus: true },
          compute(order) {
            return order.paymentStatus as PaymentStatus
          }
        },

        itemsPrice: {
          needs: { itemsPrice: true },
          compute(order) {
            return order.itemsPrice.toString()
          }
        },
        shippingPrice: {
          needs: { shippingPrice: true },
          compute(order) {
            return order.shippingPrice.toString()
          }
        },
        taxPrice: {
          needs: { taxPrice: true },
          compute(order) {
            return order.taxPrice.toString()
          }
        },
        totalPrice: {
          needs: { totalPrice: true },
          compute(order) {
            return order.totalPrice.toString()
          }
        },

        deliveredAt: {
          needs: { deliveredAt: true },
          compute(order) {
            const deliveredAt = order.deliveredAt
            if (!(deliveredAt instanceof Date)) {
              return deliveredAt
            }
            return new Date(deliveredAt).toISOString()
          }
        },

        createdAt: {
          needs: { createdAt: true },
          compute(order) {
            return order.createdAt.toISOString()
          }
        },

        updatedAt: {
          needs: { updatedAt: true },
          compute(order) {
            return order.updatedAt.toISOString()
          }
        }
      },
      orderItem: {
        price: {
          needs: { price: true },
          compute(orderItem) {
            return orderItem.price.toString()
          }
        }
      },

      review: {
        createdAt: {
          needs: { createdAt: true },
          compute(order) {
            return order.createdAt.toISOString()
          }
        },
        updatedAt: {
          needs: { updatedAt: true },
          compute(order) {
            return order.updatedAt.toISOString()
          }
        }
      }
    }
  })
}

/* ======================

====================== */

type ExtendedPrismaClient = ReturnType<typeof createExtendedPrismaClient>
const globalForPrisma = global as unknown as { prisma: ExtendedPrismaClient }

export const prisma = globalForPrisma.prisma || createExtendedPrismaClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma
