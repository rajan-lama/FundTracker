import type { PrismaClient } from "@finflow/db"
import { monthRange, addMonths, currentMonthKey } from "@finflow/utils"

interface SummaryDeps {
  prisma: PrismaClient
}

export const createSummaryService = ({ prisma }: SummaryDeps) => {
  const monthly = async (userId: string, month: string) => {
    const { start, end } = monthRange(month)

    const [income, expense, count] = await Promise.all([
      prisma.transaction.aggregate({
        where: { userId, type: "INCOME", date: { gte: start, lt: end } },
        _sum: { amountCents: true }
      }),
      prisma.transaction.aggregate({
        where: { userId, type: "EXPENSE", date: { gte: start, lt: end } },
        _sum: { amountCents: true }
      }),
      prisma.transaction.count({
        where: { userId, date: { gte: start, lt: end } }
      })
    ])

    const incomeCents = income._sum.amountCents ?? BigInt(0)
    const expenseCents = expense._sum.amountCents ?? BigInt(0)

    return {
      month,
      incomeCents,
      expenseCents,
      savingsCents: incomeCents - expenseCents,
      transactionCount: count
    }
  }

  const byCategory = async (
    userId: string,
    month: string,
    type: "INCOME" | "EXPENSE"
  ) => {
    const { start, end } = monthRange(month)

    const rows = await prisma.transaction.findMany({
      where: {
        userId,
        type,
        date: { gte: start, lt: end }
      },
      include: {
        category: { select: { id: true, name: true, icon: true, color: true } }
      }
    })

    const grouped = new Map<
      string,
      { categoryName: string; icon: string; color: string; total: bigint; count: number }
    >()

    for (const row of rows) {
      const key = row.categoryId
      const category = row.category
      const entry = grouped.get(key) ?? {
        categoryName: category?.name ?? "Uncategorized",
        icon: category?.icon ?? "tag",
        color: category?.color ?? "#6B7280",
        total: BigInt(0),
        count: 0
      }
      entry.total += row.amountCents
      entry.count += 1
      grouped.set(key, entry)
    }

    return Array.from(grouped.entries()).map(([categoryId, entry]) => ({
      categoryId,
      categoryName: entry.categoryName,
      icon: entry.icon,
      color: entry.color,
      totalCents: entry.total,
      transactionCount: entry.count
    }))
  }

  const trend = async (userId: string, months: number) => {
    const current = currentMonthKey()
    const keys: string[] = []
    for (let i = months - 1; i >= 0; i -= 1) {
      keys.push(addMonths(current, -i))
    }

    const points = await Promise.all(
      keys.map(async (key) => {
        const summary = await monthly(userId, key)
        return {
          month: key,
          incomeCents: summary.incomeCents,
          expenseCents: summary.expenseCents,
          savingsCents: summary.savingsCents
        }
      })
    )

    return points
  }

  return { monthly, byCategory, trend }
}

export type SummaryService = ReturnType<typeof createSummaryService>
