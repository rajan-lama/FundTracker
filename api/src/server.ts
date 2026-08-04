import Fastify, { type FastifyInstance, type FastifyError } from "fastify"
import cors from "@fastify/cors"
import { loadConfig, corsOrigins, type AppConfig } from "./config.js"
import { configPlugin } from "./plugins/config.js"
import { authPlugin } from "./plugins/auth.js"
import { registerAuthRoutes } from "./routes/auth.routes.js"
import { registerCategoryRoutes } from "./routes/category.routes.js"
import { registerTransactionRoutes } from "./routes/transaction.routes.js"
import { registerBudgetRoutes } from "./routes/budget.routes.js"
import { registerSummaryRoutes } from "./routes/summary.routes.js"
import { registerAdminRoutes } from "./routes/admin.routes.js"
import { createAuthService } from "./services/auth.service.js"
import { createCategoryService } from "./services/category.service.js"
import { createTransactionService } from "./services/transaction.service.js"
import { createBudgetService } from "./services/budget.service.js"
import { createSummaryService } from "./services/summary.service.js"
import { createAdminService } from "./services/admin.service.js"
import { prisma } from "@finflow/db"
import { isAppError } from "./utils/errors.js"

export const buildServer = (env: NodeJS.ProcessEnv = process.env): FastifyInstance => {
  const config: AppConfig = loadConfig(env)

  const app = Fastify({
    logger: {
      level: config.LOG_LEVEL,
      ...(config.NODE_ENV === "development"
        ? {
            transport: {
              target: "pino-pretty",
              options: { translateTime: "HH:MM:ss", ignore: "pid,hostname" }
            }
          }
        : {})
    }
  })

  app.register(configPlugin, { config })
  app.register(cors, {
    origin: (origin, cb) => {
      if (!origin) return cb(null, true)
      const allowed = corsOrigins(config)
      const wildcardSuffixes = [".monkeycode-ai.live", ".wpblockwriter.com"]
      const ok =
        allowed.includes(origin) ||
        wildcardSuffixes.some((suffix) => origin.endsWith(suffix))
      return cb(null, ok)
    },
    credentials: true
  })

  app.register(authPlugin)

  app.addHook("onClose", async () => {
    await prisma.$disconnect()
  })

  app.setErrorHandler((error: FastifyError, request, reply) => {
    if (isAppError(error)) {
      return reply.code(error.statusCode).send({
        error: error.error,
        message: error.message,
        ...(error.details !== undefined ? { details: error.details } : {})
      })
    }

    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
      return reply.code(401).send({
        error: "UNAUTHORIZED",
        message: "Invalid or expired access token"
      })
    }

    if (error.validation) {
      return reply.code(400).send({ error: "VALIDATION", message: error.message })
    }

    if (error.validation) {      return reply.code(400).send({ error: "VALIDATION", message: error.message })
    }

    request.log.error({ err: error }, "Unhandled error")
    const message =
      app.config.NODE_ENV === "production" ? "Internal server error" : error.message
    return reply.code(500).send({ error: "INTERNAL_ERROR", message })
  })

  const auth = createAuthService({
    prisma,
    tokens: {
      accessSecret: config.JWT_ACCESS_SECRET,
      refreshSecret: config.JWT_REFRESH_SECRET,
      accessTtl: config.JWT_ACCESS_TTL,
      refreshTtl: config.JWT_REFRESH_TTL
    }
  })
  const categories = createCategoryService({ prisma })
  const transactions = createTransactionService({ prisma })
  const budgets = createBudgetService({ prisma })
  const summaries = createSummaryService({ prisma })
  const admin = createAdminService({ prisma })

  app.get("/health", async () => ({ status: "ok", uptime: process.uptime() }))

  app.register(
    async (api) => registerAuthRoutes(api, { auth }),
    { prefix: "/api/v1/auth" }
  )
  app.register(
    async (api) => registerCategoryRoutes(api, { categories }),
    { prefix: "/api/v1/categories" }
  )
  app.register(
    async (api) => registerTransactionRoutes(api, { transactions }),
    { prefix: "/api/v1/transactions" }
  )
  app.register(
    async (api) => registerBudgetRoutes(api, { budgets }),
    { prefix: "/api/v1/budgets" }
  )
  app.register(
    async (api) => registerSummaryRoutes(api, { summaries }),
    { prefix: "/api/v1/summaries" }
  )
  app.register(
    async (api) => registerAdminRoutes(api, { admin }),
    { prefix: "/api/v1/admin" }
  )

  return app
}
