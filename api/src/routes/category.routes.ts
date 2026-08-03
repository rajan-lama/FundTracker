import type { FastifyInstance } from "fastify"
import type { CategoryService } from "../services/category.service.js"
import { createCategorySchema, updateCategorySchema } from "@finflow/validation"
import { serialize } from "../utils/serialize.js"
import { parse } from "../utils/validate.js"

interface CategoryRouteDeps {
  categories: CategoryService
}

export const registerCategoryRoutes = (
  app: FastifyInstance,
  { categories }: CategoryRouteDeps
) => {
  app.get(
    "/",
    { preHandler: app.authenticate },
    async (request) => {
      const query = request.query as { type?: string }
      const result = await categories.list(
        request.userId,
        query.type === "INCOME" || query.type === "EXPENSE" ? query.type : undefined
      )
      return serialize({ items: result })
    }
  )

  app.post(
    "/",
    { preHandler: app.authenticate },
    async (request, reply) => {
      const input = parse(createCategorySchema, request.body)
      const category = await categories.create(request.userId, input)
      return reply.code(201).send(serialize({ category }))
    }
  )

  app.patch(
    "/:categoryId",
    { preHandler: app.authenticate },
    async (request) => {
      const params = request.params as { categoryId: string }
      const input = parse(updateCategorySchema, request.body)
      const category = await categories.update(request.userId, params.categoryId, input)
      return serialize({ category })
    }
  )

  app.delete(
    "/:categoryId",
    { preHandler: app.authenticate },
    async (request) => {
      const params = request.params as { categoryId: string }
      const result = await categories.remove(request.userId, params.categoryId)
      return serialize(result)
    }
  )
}
