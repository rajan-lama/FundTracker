import type { FastifyInstance } from "fastify"
import {
  createTestServer,
  registerUser,
  authHeaders,
  resetDatabase,
  makeUser
} from "./helpers.js"

describe("Auth", () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = await createTestServer()
  })

  beforeEach(async () => {
    await resetDatabase()
  })

  afterAll(async () => {
    await app.close()
  })

  describe("register", () => {
    it("registers a new user and returns tokens", async () => {
      const user = makeUser()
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
      expect(body.user.email).toBe(user.email)
      expect(body.user.passwordHash).toBeUndefined()
      expect(body.accessToken).toBeTruthy()
      expect(body.refreshToken).toBeTruthy()
    })

    it("creates default categories for the user", async () => {
      const user = makeUser()
      await app.inject({
        method: "POST",
        url: "/api/v1/auth/register",
        payload: { email: user.email, password: user.password, name: user.name }
      })

      const loginRes = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        payload: { email: user.email, password: user.password }
      })
      const { accessToken } = loginRes.json()

      const catRes = await app.inject({
        method: "GET",
        url: "/api/v1/categories",
        headers: authHeaders(accessToken)
      })
      const cats = catRes.json().items
      expect(cats.length).toBeGreaterThan(0)
      expect(cats.some((c: { type: string }) => c.type === "INCOME")).toBe(true)
      expect(cats.some((c: { type: string }) => c.type === "EXPENSE")).toBe(true)
    })

    it("rejects duplicate email", async () => {
      const user = makeUser()
      const payload = { email: user.email, password: user.password, name: user.name }
      await app.inject({ method: "POST", url: "/api/v1/auth/register", payload })
      const res = await app.inject({ method: "POST", url: "/api/v1/auth/register", payload })
      expect(res.statusCode).toBe(409)
    })

    it("rejects weak passwords", async () => {
      const res = await app.inject({
        method: "POST",
        url: "/api/v1/auth/register",
        payload: { email: "weak@test.com", password: "short", name: "Weak" }
      })
      expect(res.statusCode).toBe(400)
    })

    it("rejects invalid emails", async () => {
      const res = await app.inject({
        method: "POST",
        url: "/api/v1/auth/register",
        payload: { email: "not-an-email", password: "Password123!", name: "Bad" }
      })
      expect(res.statusCode).toBe(400)
    })
  })

  describe("login", () => {
    it("logs in with correct credentials", async () => {
      const { user } = await registerUser(app)
      const res = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        payload: { email: user.email, password: user.password }
      })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.accessToken).toBeTruthy()
      expect(body.refreshToken).toBeTruthy()
    })

    it("rejects wrong password", async () => {
      const { user } = await registerUser(app)
      const res = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        payload: { email: user.email, password: "WrongPassword1!" }
      })
      expect(res.statusCode).toBe(401)
    })

    it("rejects unknown email", async () => {
      const res = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        payload: { email: "nobody@test.com", password: "Whatever123!" }
      })
      expect(res.statusCode).toBe(401)
    })
  })

  describe("refresh", () => {
    it("rotates the refresh token", async () => {
      const { refreshToken } = await registerUser(app)
      const res = await app.inject({
        method: "POST",
        url: "/api/v1/auth/refresh",
        payload: { refreshToken }
      })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.accessToken).toBeTruthy()
      expect(body.refreshToken).not.toBe(refreshToken)
    })

    it("rejects an already-used refresh token", async () => {
      const { refreshToken } = await registerUser(app)
      await app.inject({
        method: "POST",
        url: "/api/v1/auth/refresh",
        payload: { refreshToken }
      })
      const res = await app.inject({
        method: "POST",
        url: "/api/v1/auth/refresh",
        payload: { refreshToken }
      })
      expect(res.statusCode).toBe(401)
    })

    it("rejects garbage tokens", async () => {
      const res = await app.inject({
        method: "POST",
        url: "/api/v1/auth/refresh",
        payload: { refreshToken: "not-a-real-token" }
      })
      expect(res.statusCode).toBe(401)
    })
  })

  describe("me", () => {
    it("returns the current user", async () => {
      const { accessToken } = await registerUser(app)
      const res = await app.inject({
        method: "GET",
        url: "/api/v1/auth/me",
        headers: authHeaders(accessToken)
      })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.user.email).toBeTruthy()
      expect(body.user.passwordHash).toBeUndefined()
    })

    it("rejects missing token", async () => {
      const res = await app.inject({ method: "GET", url: "/api/v1/auth/me" })
      expect(res.statusCode).toBe(401)
    })

    it("rejects invalid token", async () => {
      const res = await app.inject({
        method: "GET",
        url: "/api/v1/auth/me",
        headers: { authorization: "Bearer garbage.token.value" }
      })
      expect(res.statusCode).toBe(401)
    })
  })

  describe("change-password", () => {
    it("changes the password and invalidates sessions", async () => {
      const { user, accessToken, refreshToken } = await registerUser(app)
      const res = await app.inject({
        method: "POST",
        url: "/api/v1/auth/change-password",
        headers: authHeaders(accessToken),
        payload: { currentPassword: user.password, newPassword: "NewPassword456!" }
      })
      expect(res.statusCode).toBe(200)

      const oldLogin = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        payload: { email: user.email, password: user.password }
      })
      expect(oldLogin.statusCode).toBe(401)

      const newLogin = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        payload: { email: user.email, password: "NewPassword456!" }
      })
      expect(newLogin.statusCode).toBe(200)

      const refreshRes = await app.inject({
        method: "POST",
        url: "/api/v1/auth/refresh",
        payload: { refreshToken }
      })
      expect(refreshRes.statusCode).toBe(401)
    })
  })
})
