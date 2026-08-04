import type { FastifyInstance } from "fastify"
import type { TransactionService } from "../services/transaction.service.js"
import {
  createTransactionSchema,
  updateTransactionSchema,
  listTransactionsQuerySchema
} from "@finflow/validation"
import { serialize } from "../utils/serialize.js"
import { parse } from "../utils/validate.js"

interface TransactionRouteDeps {
  transactions: TransactionService
}

export const registerTransactionRoutes = (
  app: FastifyInstance,
  { transactions }: TransactionRouteDeps
) => {
  app.get(
    "/",
    { preHandler: app.authenticate },
    async (request) => {
      const query = parse(listTransactionsQuerySchema, request.query)
      const result = await transactions.list(request.userId, query)
      return serialize(result)
    }
  )

  app.get(
    "/:transactionId",
    { preHandler: app.authenticate },
    async (request) => {
      const params = request.params as { transactionId: string }
      const transaction = await transactions.get(request.userId, params.transactionId)
      return serialize({ transaction })
    }
  )

  app.post(
    "/",
    { preHandler: app.authenticate },
    async (request, reply) => {
      const input = parse(createTransactionSchema, request.body)
      const clientUuid = request.headers["x-client-uuid"]
      const transaction = await transactions.create(
        request.userId,
        input,
        typeof clientUuid === "string" && clientUuid ? clientUuid : undefined
      )
      return reply.code(201).send(serialize({ transaction }))
    }
  )

  app.patch(
    "/:transactionId",
    { preHandler: app.authenticate },
    async (request) => {
      const params = request.params as { transactionId: string }
      const input = parse(updateTransactionSchema, request.body)
      const transaction = await transactions.update(request.userId, params.transactionId, input)
      return serialize({ transaction })
    }
  )

  app.delete(
    "/:transactionId",
    { preHandler: app.authenticate },
    async (request) => {
      const params = request.params as { transactionId: string }
      const result = await transactions.remove(request.userId, params.transactionId)
      return serialize(result)
    }
  )
}
