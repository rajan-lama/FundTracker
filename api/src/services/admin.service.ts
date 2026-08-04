import type { Category, PrismaClient, User } from "@finflow/db"
import type { CreateCategoryInput, UpdateCategoryInput } from "@finflow/validation"
import { AppError } from "../utils/errors.js"

interface AdminDeps {
  prisma: PrismaClient
}

export interface AdminService {
  listUsers: (
    page: number,
    pageSize: number,
    search?: string
  ) => Promise<{
    items: Array<Pick<User, "id" | "email" | "name" | "role" | "createdAt" | "updatedAt"> & {
      transactionCount: number
    }>
    total: number
    page: number
    pageSize: number
  }>
  userDetail: (
    userId: string
  ) => Promise<Omit<User, "passwordHash"> & { stats: { transactions: number; categories: number; budgets: number } }>
  listGlobalCategories: (type?: "INCOME" | "EXPENSE") => Promise<Category[]>
  createGlobalCategory: (input: CreateCategoryInput) => Promise<Category>
  updateGlobalCategory: (
    categoryId: string,
    input: UpdateCategoryInput
  ) => Promise<Category>
  platformStats: () => Promise<{
    totalUsers: number
    totalTransactions: number
    totalCategories: number
    totalExpenseCents: bigint
  }>
}

export const createAdminService = ({ prisma }: AdminDeps): AdminService => {
  const listUsers = async (page: number, pageSize: number, search?: string) => {
    const where = search
      ? {
          OR: [
            { email: { contains: search, mode: "insensitive" as const } },
            { name: { contains: search, mode: "insensitive" as const } }
          ]
        }
      : {}

    const [items, total] = await prisma.$transaction([
      prisma.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          createdAt: true,
          updatedAt: true,
          _count: { select: { transactions: true } }
        }
      }),
      prisma.user.count({ where })
    ])

    return {
      items: items.map(({ _count, ...user }) => ({ ...user, transactionCount: _count.transactions })),
      total,
      page,
      pageSize
    }
  }

  const userDetail = async (userId: string) => {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { _count: { select: { transactions: true, categories: true, budgets: true } } }
    })
    if (!user) {
      throw AppError.notFound("User not found")
    }
    const { _count, passwordHash: _passwordHash, ...safe } = user
    return { ...safe, stats: _count }
  }

  const listGlobalCategories = async (type?: "INCOME" | "EXPENSE") => {
    return prisma.category.findMany({
      where: { userId: null, ...(type ? { type } : {}) },
      orderBy: { name: "asc" }
    })
  }

  const createGlobalCategory = async (input: CreateCategoryInput) => {
    const existing = await prisma.category.findFirst({
      where: { userId: null, name: input.name, type: input.type }
    })
    if (existing) {
      throw AppError.conflict("A global category with this name already exists")
    }
    return prisma.category.create({
      data: {
        userId: null,
        name: input.name,
        icon: input.icon,
        color: input.color,
        type: input.type,
        isDefault: true
      }
    })
  }

  const updateGlobalCategory = async (categoryId: string, input: UpdateCategoryInput) => {
    const category = await prisma.category.findFirst({
      where: { id: categoryId, userId: null }
    })
    if (!category) {
      throw AppError.notFound("Global category not found")
    }
    return prisma.category.update({
      where: { id: categoryId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.icon !== undefined ? { icon: input.icon } : {}),
        ...(input.color !== undefined ? { color: input.color } : {}),
        ...(input.type !== undefined ? { type: input.type } : {})
      }
    })
  }

  const platformStats = async () => {
    const [users, transactions, categories, totalVolume] = await Promise.all([
      prisma.user.count(),
      prisma.transaction.count(),
      prisma.category.count(),
      prisma.transaction.aggregate({
        where: { type: "EXPENSE" },
        _sum: { amountCents: true }
      })
    ])
    return {
      totalUsers: users,
      totalTransactions: transactions,
      totalCategories: categories,
      totalExpenseCents: totalVolume._sum.amountCents ?? BigInt(0)
    }
  }

  return {
    listUsers,
    userDetail,
    listGlobalCategories,
    createGlobalCategory,
    updateGlobalCategory,
    platformStats
  }
}
