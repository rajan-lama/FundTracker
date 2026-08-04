import type { PrismaClient } from "@finflow/db"
import type { SetBudgetInput } from "@finflow/validation"
import { monthRange } from "@finflow/utils"
import { AppError } from "../utils/errors.js"

interface BudgetDeps {
  prisma: PrismaClient
}

export const createBudgetService = ({ prisma }: BudgetDeps) => {
  const set = async (userId: string, input: SetBudgetInput) => {
    const categoryId = input.categoryId ?? null
    if (categoryId) {
      const category = await prisma.category.findFirst({
        where: { id: categoryId, userId }
      })
      if (!category) {
        throw AppError.badRequest("Category does not exist for this user")
      }
      if (category.type !== "EXPENSE") {
        throw AppError.badRequest("Budgets can only be set on expense categories")
      }
    }

    const amount = BigInt(input.amountCents)
    if (categoryId) {
      return prisma.budget.upsert({
        where: {
          userId_month_categoryId: { userId, month: input.month, categoryId }
        },
        update: { amountCents: amount },
        create: {
          userId,
          month: input.month,
          categoryId,
          amountCents: amount
        }
      })
    }

    const existing = await prisma.budget.findFirst({
      where: { userId, month: input.month, categoryId: null }
    })
    if (existing) {
      return prisma.budget.update({
        where: { id: existing.id },
        data: { amountCents: amount }
      })
    }
    return prisma.budget.create({
      data: {
        userId,
        month: input.month,
        categoryId: null,
        amountCents: amount
      }
    })
  }

  const list = async (userId: string, month?: string) => {
    const budgets = await prisma.budget.findMany({
      where: { userId, ...(month ? { month } : {}) },
      orderBy: [{ month: "desc" }, { categoryId: "asc" }]
    })
    return budgets
  }

  const remove = async (userId: string, budgetId: string) => {
    const budget = await prisma.budget.findFirst({
      where: { id: budgetId, userId }
    })
    if (!budget) {
      throw AppError.notFound("Budget not found")
    }
    await prisma.budget.delete({ where: { id: budgetId } })
    return { success: true }
  }

  const status = async (userId: string, month: string) => {
    const { start, end } = monthRange(month)

    const [budgets, spentByCategory] = await Promise.all([
      prisma.budget.findMany({ where: { userId, month } }),
      prisma.transaction.groupBy({
        by: ["categoryId"],
        where: {
          userId,
          type: "EXPENSE",
          date: { gte: start, lt: end }
        },
        _sum: { amountCents: true },
        _count: { id: true }
      })
    ])

    const spentByCategoryMap = new Map(
      spentByCategory.map((row) => [row.categoryId, row._sum.amountCents ?? BigInt(0)])
    )

    const overallBudget = budgets.find((b) => b.categoryId === null)
    const overallSpent = Array.from(spentByCategoryMap.values()).reduce(
      (acc, v) => acc + v,
      BigInt(0)
    )

    const overall =
      overallBudget || budgets.length > 0
        ? {
            budget: overallBudget
              ? { id: overallBudget.id, amountCents: overallBudget.amountCents }
              : null,
            spentCents: overallSpent,
            remainingCents: overallBudget
              ? overallBudget.amountCents - overallSpent
              : BigInt(0),
            usedPercent: overallBudget
              ? percentOf(overallSpent, overallBudget.amountCents)
              : 0
          }
        : null

    const byCategory = budgets
      .filter((b) => b.categoryId !== null)
      .map((b) => {
        const spent = spentByCategoryMap.get(b.categoryId!) ?? BigInt(0)
        return {
          id: b.id,
          categoryId: b.categoryId,
          amountCents: b.amountCents,
          spentCents: spent,
          remainingCents: b.amountCents - spent,
          usedPercent: percentOf(spent, b.amountCents)
        }
      })

    return { month, overall, byCategory }
  }

  return { set, list, remove, status }
}

const percentOf = (part: bigint, whole: bigint): number => {
  if (whole <= BigInt(0)) return 0
  return Math.min(999, Number((part * BigInt(1000)) / whole) / 10)
}

export type BudgetService = ReturnType<typeof createBudgetService>
