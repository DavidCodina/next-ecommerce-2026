import 'dotenv/config'
import { prisma } from './prisma'
import sampleData from './sample-data'
import { auth } from '@/lib/auth'

const MOCK_USER_NAME = process.env.MOCK_USER_NAME!
const MOCK_USER_EMAIL = process.env.MOCK_USER_EMAIL!
const MOCK_USER_PASSWORD = process.env.MOCK_USER_PASSWORD!

if (
  typeof MOCK_USER_NAME !== 'string' ||
  typeof MOCK_USER_EMAIL !== 'string' ||
  typeof MOCK_USER_PASSWORD !== 'string'
) {
  throw new Error('MOCK_USER_NAME, MOCK_USER_EMAIL and MOCK_USER_PASSWORD must all be set prior to seeding.')
}

// Note: Brad uses his own hash function, but Better Auth has:
// const ctx = await auth.$context
// const hashed = await ctx.password.hash(password)

/* ========================================================================

======================================================================== */
// To run this script do: npx tsx ./src/lib/db/seed
// The prisma import depends on the PrismaClient from generated/
// Also, the app must be running before you can use `prisma` or `auth`.

async function main() {
  await prisma.product.deleteMany()
  await prisma.account.deleteMany()
  await prisma.session.deleteMany()
  await prisma.verification.deleteMany()
  await prisma.user.deleteMany()

  await prisma.product.createMany({ data: sampleData.products })

  await auth.api.signUpEmail({
    body: { name: MOCK_USER_NAME, email: MOCK_USER_EMAIL, password: MOCK_USER_PASSWORD }
  })

  const updatedUser = await prisma.user.update({
    where: { email: MOCK_USER_EMAIL },
    data: { role: 'ADMIN', emailVerified: true }
  })

  console.log('User created: ', updatedUser)
  console.log('Database seeded successfully!')
}

main()
  .catch((err) => {
    console.error(err)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
