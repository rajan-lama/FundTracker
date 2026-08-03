import type { Category, PrismaClient } from "@finflow/db"
import type { CreateCategoryInput, UpdateCategoryInput } from "@finflow/validation"
import { AppError } from "../utils/errors.js"

interface CategoryDeps {
  prisma: PrismaClient
}

export interface CategoryService {
  list: (userId: string, type?: "INCOME" | "EXPENSE") => Promise<Category[]>
  getOwned: (userId: string, categoryId: string) => Promise<Category>
  create: (userId: string, input: CreateCategoryInput) => Promise<Category>
  update: (
    userId: string,
    categoryId: string,
    input: UpdateCategoryInput
  ) => Promise<Category>
  remove: (userId: string, categoryId: string) => Promise<{ success: true }>
}

export const createCategoryService = ({ prisma }: CategoryDeps): CategoryService => {
  const list = async (userId: string, type?: "INCOME" | "EXPENSE") => {
    return prisma.category.findMany({
      where: {
        userId,
        ...(type ? { type } : {})
      },
      orderBy: [{ isDefault: "desc" }, { name: "asc" }]
    })
  }

  const getOwned = async (userId: string, categoryId: string) => {
    const category = await prisma.category.findFirst({
      where: { id: categoryId, userId }
    })
    if (!category) {
      throw AppError.notFound("Category not found")
    }
    return category
  }

  const create = async (userId: string, input: CreateCategoryInput) => {
    const existing = await prisma.category.findFirst({
      where: { userId, name: input.name, type: input.type }
    })
    if (existing) {
      throw AppError.conflict("A category with this name already exists")
    }
    return prisma.category.create({
      data: {
        userId,
        name: input.name,
        icon: input.icon,
        color: input.color,
        type: input.type,
        isDefault: false
      }
    })
  }

  const update = async (
    userId: string,
    categoryId: string,
    input: UpdateCategoryInput
  ) => {
    await getOwned(userId, categoryId)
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

  const remove = async (userId: string, categoryId: string) => {
    const category = await getOwned(userId, categoryId)
    if (category.isDefault) {
      throw AppError.forbidden("Default categories cannot be deleted")
    }
    try {
      await prisma.category.delete({ where: { id: categoryId } })
    } catch (err) {
      const isFk = err instanceof Error && err.message.includes("Foreign key constraint")
      if (isFk) {
        throw AppError.conflict(
          "This category has transactions. Move them to another category before deleting."
        )
      }
      throw err
    }
    return { success: true as const }
  }

  return { list, getOwned, create, update, remove }
}
