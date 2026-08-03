import type { FastifyInstance } from "fastify"
import { buildServer } from "../src/server.js"
import { cleanDatabase } from "./setup.js"

export interface TestUser {
  id: string
  email: string
  password: string
  name: string
}

export const createTestServer = async (): Promise<FastifyInstance> => {
  const app = buildServer({
    NODE_ENV: "test",
    DATABASE_URL: process.env.DATABASE_URL!,
    JWT_ACCESS_SECRET: "test-access-secret-at-least-16-chars",
    JWT_REFRESH_SECRET: "test-refresh-secret-at-least-16-chars",
    JWT_ACCESS_TTL: "15m",
    JWT_REFRESH_TTL: "1d",
    CORS_ORIGINS: "http://localhost:5173",
    LOG_LEVEL: "silent"
  })
  return app
}

export const resetDatabase = (): Promise<void> => cleanDatabase()

let counter = 0

export const makeUser = (): TestUser => {
  counter += 1
  return {
    id: "",
    email: `user${counter}@test.com`,
    password: "TestPassword123!",
    name: `User ${counter}`
  }
}

export const registerUser = async (
  app: FastifyInstance,
  user: TestUser = makeUser()
): Promise<{ user: TestUser; accessToken: string; refreshToken: string }> => {
  const res = await app.inject({
    method: "POST",
    url: "/api/v1/auth/register",
    payload: {
      email: user.email,
      password: user.password,
      name: user.name
    }
  })
  expect(res.statusCode).toBe(201)
  const body = res.json()
  return {
    user: { ...user, id: body.user.id },
    accessToken: body.accessToken,
    refreshToken: body.refreshToken
  }
}

export const authHeaders = (accessToken: string): Record<string, string> => ({
  authorization: `Bearer ${accessToken}`
})
