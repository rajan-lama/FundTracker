import type { FastifyInstance, FastifyRequest } from "fastify"
import fp from "fastify-plugin"
import jwtPlugin from "@fastify/jwt"
import { prisma } from "@finflow/db"
import type { AccessTokenPayload } from "@finflow/security"
import { AppError } from "../utils/errors.js"

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: AccessTokenPayload
    user: AccessTokenPayload
  }
}

export const authPlugin = fp(
  async (app: FastifyInstance) => {
    await app.register(jwtPlugin, {
      secret: app.config.JWT_ACCESS_SECRET
    })

    const authenticate = async (request: FastifyRequest) => {
      let payload: AccessTokenPayload
      try {
        payload = await request.jwtVerify()
      } catch {
        throw AppError.unauthorized("Invalid or expired access token")
      }

      if (payload.type !== "access") {
        throw AppError.unauthorized("Invalid access token")
      }

      const user = await prisma.user.findUnique({ where: { id: payload.sub } })
      if (!user) {
        throw AppError.unauthorized("Account no longer exists")
      }

      request.userId = user.id
      request.userRole = user.role
    }

    const requireAdmin = async (request: FastifyRequest) => {
      await authenticate(request)
      if (request.userRole !== "ADMIN") {
        throw AppError.forbidden("Admin access required")
      }
    }

    app.decorate("authenticate", authenticate)
    app.decorate("requireAdmin", requireAdmin)
  },
  { name: "auth" }
)
