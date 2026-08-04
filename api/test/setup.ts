import { migrateCurrentDatabase, prisma } from "@finflow/db"

beforeAll(async () => {
  migrateCurrentDatabase()
  await prisma.$connect()
})

afterAll(async () => {
  await cleanDatabase()
  await prisma.$disconnect()
})

export const cleanDatabase = async (): Promise<void> => {
  await prisma.transaction.deleteMany()
  await prisma.budget.deleteMany()
  await prisma.session.deleteMany()
  await prisma.category.deleteMany()
  await prisma.user.deleteMany()
}

export {}
