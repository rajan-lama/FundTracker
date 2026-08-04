import type { PrismaClient, Transaction } from "@finflow/db"
import type {
  CreateTransactionInput,
  UpdateTransactionInput,
  ListTransactionsQuery
} from "@finflow/validation"
import { monthRange } from "@finflow/utils"
import { AppError } from "../utils/errors.js"

interface TransactionDeps {
  prisma: PrismaClient
}

type TransactionWithCategory = Transaction & {
  category: { id: string; name: string; icon: string; color: string; type: "INCOME" | "EXPENSE" }
}

export interface TransactionService {
  list: (
    userId: string,
    query: ListTransactionsQuery
  ) => Promise<{
    items: TransactionWithCategory[]
    total: number
    page: number
    pageSize: number
  }>
  get: (userId: string, transactionId: string) => Promise<TransactionWithCategory>
  create: (
    userId: string,
    input: CreateTransactionInput,
    clientUuid?: string
  ) => Promise<TransactionWithCategory>
  update: (
    userId: string,
    transactionId: string,
    input: UpdateTransactionInput
  ) => Promise<TransactionWithCategory>
  remove: (userId: string, transactionId: string) => Promise<{ success: true }>
}

export const createTransactionService = ({ prisma }: TransactionDeps): TransactionService => {
  const assertCategory = async (
    userId: string,
    categoryId: string,
    type: "INCOME" | "EXPENSE"
  ) => {
    const category = await prisma.category.findFirst({
      where: { id: categoryId, userId }
    })
    if (!category) {
      throw AppError.badRequest("Category does not exist for this user")
    }
    if (category.type !== type) {
      throw AppError.badRequest(
        `Category "${category.name}" is a ${category.type.toLowerCase()} category`
      )
    }
    return category
  }

  const list = async (
    userId: string,
    query: ListTransactionsQuery
  ) => {
    const { page, pageSize } = query
    const dateFilter: Record<string, Date> = {}
    if (query.month) {
      const { start, end } = monthRange(query.month)
      dateFilter.gte = start
      dateFilter.lt = end
    }
    if (query.from) {
      dateFilter.gte = new Date(`${query.from}T00:00:00.000Z`)
    }
    if (query.to) {
      dateFilter.lte = new Date(`${query.to}T23:59:59.999Z`)
    }

    const where = {
      userId,
      ...(query.type ? { type: query.type } : {}),
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(Object.keys(dateFilter).length > 0 ? { date: dateFilter } : {})
    }

    const [items, total] = await prisma.$transaction([
      prisma.transaction.findMany({
        where,
        include: {
          category: { select: { id: true, name: true, icon: true, color: true, type: true } }
        },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      prisma.transaction.count({ where })
    ])

    return { items, total, page, pageSize }
  }

  const get = async (userId: string, transactionId: string) => {
    const transaction = await prisma.transaction.findFirst({
      where: { id: transactionId, userId },
      include: {
        category: { select: { id: true, name: true, icon: true, color: true, type: true } }
      }
    })
    if (!transaction) {
      throw AppError.notFound("Transaction not found")
    }
    return transaction
  }

  const create = async (
    userId: string,
    input: CreateTransactionInput,
    clientUuid?: string
  ) => {
    await assertCategory(userId, input.categoryId, input.type)

    // Idempotent create: when the client supplies its own uuid (v4), reuse it as
    // the transaction id. A retry after a lost response finds the row created on
    // the earlier attempt and returns it instead of inserting a duplicate.
    if (clientUuid) {
      const existing = await prisma.transaction.findFirst({
        where: { id: clientUuid, userId },
        select: { id: true }
      })
      if (existing) {
        return get(userId, clientUuid)
      }
    }

    return prisma.transaction.create({
      data: {
        userId,
        categoryId: input.categoryId,
        type: input.type,
        amountCents: BigInt(input.amountCents),
        note: input.note ?? null,
        date: new Date(`${input.date}T00:00:00.000Z`),
        ...(clientUuid ? { id: clientUuid } : {})
      },
      include: {
        category: { select: { id: true, name: true, icon: true, color: true, type: true } }
      }
    })
  }

  const update = async (
    userId: string,
    transactionId: string,
    input: UpdateTransactionInput
  ) => {
    const existing = await get(userId, transactionId)
    const categoryId = input.categoryId ?? existing.categoryId
    const type = input.type ?? existing.type

    await assertCategory(userId, categoryId, type)

    return prisma.transaction.update({
      where: { id: transactionId },
      data: {
        ...(input.type !== undefined ? { type: input.type } : {}),
        ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
        ...(input.amountCents !== undefined ? { amountCents: BigInt(input.amountCents) } : {}),
        ...(input.note !== undefined ? { note: input.note } : {}),
        ...(input.date !== undefined ? { date: new Date(`${input.date}T00:00:00.000Z`) } : {})
      },
      include: {
        category: { select: { id: true, name: true, icon: true, color: true, type: true } }
      }
    })
  }

  const remove = async (userId: string, transactionId: string) => {
    await get(userId, transactionId)
    await prisma.transaction.delete({ where: { id: transactionId } })
    return { success: true as const }
  }

  return { list, get, create, update, remove }
}
