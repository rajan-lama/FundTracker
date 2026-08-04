import type { FastifyInstance } from "fastify"
import type { SummaryService } from "../services/summary.service.js"
import { summaryQuerySchema, trendQuerySchema } from "@finflow/validation"
import { currentMonthKey } from "@finflow/utils"
import { serialize } from "../utils/serialize.js"
import { parse } from "../utils/validate.js"

interface SummaryRouteDeps {
  summaries: SummaryService
}

export const registerSummaryRoutes = (
  app: FastifyInstance,
  { summaries }: SummaryRouteDeps
) => {
  app.get(
    "/monthly",
    { preHandler: app.authenticate },
    async (request) => {
      const query = parse(summaryQuerySchema, request.query)
      const summary = await summaries.monthly(request.userId, query.month ?? currentMonthKey())
      return serialize(summary)
    }
  )

  app.get(
    "/by-category",
    { preHandler: app.authenticate },
    async (request) => {
      const query = parse(summaryQuerySchema, request.query)
      const month = query.month ?? currentMonthKey()
      const [expense, income] = await Promise.all([
        summaries.byCategory(request.userId, month, "EXPENSE"),
        summaries.byCategory(request.userId, month, "INCOME")
      ])
      return serialize({ month, expense, income })
    }
  )

  app.get(
    "/trend",
    { preHandler: app.authenticate },
    async (request) => {
      const query = parse(trendQuerySchema, request.query)
      const points = await summaries.trend(request.userId, query.months)
      return serialize({ points })
    }
  )
}
