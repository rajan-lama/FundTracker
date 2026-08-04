import type { FastifyInstance } from "fastify"
import type { AdminService } from "../services/admin.service.js"
import { createCategorySchema, updateCategorySchema } from "@finflow/validation"
import { z } from "zod"
import { serialize } from "../utils/serialize.js"
import { parse } from "../utils/validate.js"

const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional()
})

interface AdminRouteDeps {
  admin: AdminService
}

export const registerAdminRoutes = (app: FastifyInstance, { admin }: AdminRouteDeps) => {
  app.get(
    "/stats",
    { preHandler: app.requireAdmin },
    async () => serialize(await admin.platformStats())
  )

  app.get(
    "/users",
    { preHandler: app.requireAdmin },
    async (request) => {
      const query = parse(paginationSchema, request.query)
      const result = await admin.listUsers(query.page, query.pageSize, query.search)
      return serialize(result)
    }
  )

  app.get(
    "/users/:userId",
    { preHandler: app.requireAdmin },
    async (request) => {
      const params = request.params as { userId: string }
      return serialize(await admin.userDetail(params.userId))
    }
  )

  app.get(
    "/categories",
    { preHandler: app.requireAdmin },
    async (request) => {
      const query = request.query as { type?: string }
      const items = await admin.listGlobalCategories(
        query.type === "INCOME" || query.type === "EXPENSE" ? query.type : undefined
      )
      return serialize({ items })
    }
  )

  app.post(
    "/categories",
    { preHandler: app.requireAdmin },
    async (request, reply) => {
      const input = parse(createCategorySchema, request.body)
      const category = await admin.createGlobalCategory(input)
      return reply.code(201).send(serialize({ category }))
    }
  )

  app.patch(
    "/categories/:categoryId",
    { preHandler: app.requireAdmin },
    async (request) => {
      const params = request.params as { categoryId: string }
      const input = parse(updateCategorySchema, request.body)
      const category = await admin.updateGlobalCategory(params.categoryId, input)
      return serialize({ category })
    }
  )
}
