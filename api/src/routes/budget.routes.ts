import type { FastifyInstance } from "fastify"
import type { BudgetService } from "../services/budget.service.js"
import { setBudgetSchema, listBudgetsQuerySchema } from "@finflow/validation"
import { currentMonthKey } from "@finflow/utils"
import { serialize } from "../utils/serialize.js"
import { parse } from "../utils/validate.js"

interface BudgetRouteDeps {
  budgets: BudgetService
}

export const registerBudgetRoutes = (
  app: FastifyInstance,
  { budgets }: BudgetRouteDeps
) => {
  app.get(
    "/",
    { preHandler: app.authenticate },
    async (request) => {
      const query = parse(listBudgetsQuerySchema, request.query)
      const items = await budgets.list(request.userId, query.month)
      return serialize({ items })
    }
  )

  app.get(
    "/status",
    { preHandler: app.authenticate },
    async (request) => {
      const query = parse(listBudgetsQuerySchema, request.query)
      const status = await budgets.status(request.userId, query.month ?? currentMonthKey())
      return serialize(status)
    }
  )

  app.put(
    "/",
    { preHandler: app.authenticate },
    async (request, reply) => {
      const input = parse(setBudgetSchema, request.body)
      const budget = await budgets.set(request.userId, input)
      return reply.code(200).send(serialize({ budget }))
    }
  )

  app.delete(
    "/:budgetId",
    { preHandler: app.authenticate },
    async (request) => {
      const params = request.params as { budgetId: string }
      const result = await budgets.remove(request.userId, params.budgetId)
      return serialize(result)
    }
  )
}
