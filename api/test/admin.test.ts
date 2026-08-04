import type { FastifyInstance } from "fastify"
import { prisma } from "@finflow/db"
import { hashPassword } from "@finflow/security"
import { createTestServer, registerUser, authHeaders, resetDatabase } from "./helpers.js"

describe("Admin", () => {
  let app: FastifyInstance
  let adminToken: string

  beforeAll(async () => {
    app = await createTestServer()
  })

  beforeEach(async () => {
    await resetDatabase()

    const passwordHash = await hashPassword("AdminPassword123!")
    await prisma.user.create({
      data: {
        email: "admin@test.com",
        name: "Admin",
        passwordHash,
        role: "ADMIN"
      }
    })

    const login = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { email: "admin@test.com", password: "AdminPassword123!" }
    })
    adminToken = login.json().accessToken
  })

  afterAll(async () => {
    await app.close()
  })

  it("returns platform stats for admins", async () => {
    await registerUser(app)
    const res = await app.inject({
      method: "GET",
      url: "/api/v1/admin/stats",
      headers: authHeaders(adminToken)
    })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.totalUsers).toBeGreaterThanOrEqual(2)
    expect(typeof body.totalTransactions).toBe("number")
  })

  it("blocks non-admin users from admin routes", async () => {
    const user = await registerUser(app)
    const res = await app.inject({
      method: "GET",
      url: "/api/v1/admin/stats",
      headers: authHeaders(user.accessToken)
    })
    expect(res.statusCode).toBe(403)
  })

  it("requires authentication for admin routes", async () => {
    const res = await app.inject({ method: "GET", url: "/api/v1/admin/stats" })
    expect(res.statusCode).toBe(401)
  })

  it("lists users with transaction counts", async () => {
    await registerUser(app)
    const res = await app.inject({
      method: "GET",
      url: "/api/v1/admin/users",
      headers: authHeaders(adminToken)
    })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.items.length).toBeGreaterThanOrEqual(2)
    expect(typeof body.items[0].transactionCount).toBe("number")
    expect(body.items[0].passwordHash).toBeUndefined()
  })

  it("lists global categories", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/v1/admin/categories",
      headers: authHeaders(adminToken)
    })
    expect(res.statusCode).toBe(200)
    const items = res.json().items
    expect(Array.isArray(items)).toBe(true)
  })

  it("creates a global category", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/admin/categories",
      headers: authHeaders(adminToken),
      payload: { name: "Fees", icon: "banknote", color: "#334155", type: "EXPENSE" }
    })
    expect(res.statusCode).toBe(201)
    expect(res.json().category.userId).toBeNull()
  })
})
