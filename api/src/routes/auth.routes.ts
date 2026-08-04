import type { FastifyInstance } from "fastify"
import type { AuthService } from "../services/auth.service.js"
import {
  registerSchema,
  loginSchema,
  refreshSchema,
  changePasswordSchema,
  updateProfileSchema
} from "@finflow/validation"
import { serialize } from "../utils/serialize.js"
import { parse } from "../utils/validate.js"
import { toPublicUser } from "../utils/mappers.js"

interface AuthRouteDeps {
  auth: AuthService
}

export const registerAuthRoutes = (app: FastifyInstance, { auth }: AuthRouteDeps) => {
  app.post("/register", async (request, reply) => {
    const input = parse(registerSchema, request.body)
    const result = await auth.register(input)
    return reply
      .code(201)
      .send(serialize({ ...result, user: toPublicUser(result.user) }))
  })

  app.post("/login", async (request, reply) => {
    const input = parse(loginSchema, request.body)
    const result = await auth.login(input)
    return reply.send(serialize({ ...result, user: toPublicUser(result.user) }))
  })

  app.post("/refresh", async (request, reply) => {
    const input = parse(refreshSchema, request.body)
    const result = await auth.refresh(input.refreshToken)
    return reply.send(serialize({ ...result, user: toPublicUser(result.user) }))
  })

  app.post("/logout", async (request, reply) => {
    const input = parse(refreshSchema, request.body)
    await auth.logout(input.refreshToken)
    return reply.send({ success: true })
  })

  app.get("/me", { preHandler: app.authenticate }, async (request) => {
    const user = await auth.getProfile(request.userId)
    return serialize({ user: toPublicUser(user) })
  })

  app.post(
    "/change-password",
    { preHandler: app.authenticate },
    async (request, reply) => {
      const input = parse(changePasswordSchema, request.body)
      await auth.changePassword(request.userId, input)
      return reply.send({ success: true })
    }
  )

  app.patch(
    "/profile",
    { preHandler: app.authenticate },
    async (request) => {
      const input = parse(updateProfileSchema, request.body)
      const user = await auth.updateProfile(request.userId, input)
      return serialize({ user: toPublicUser(user) })
    }
  )
}
