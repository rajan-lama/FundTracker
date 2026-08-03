import type { FastifyInstance } from "fastify"
import { createTestServer, registerUser, authHeaders, resetDatabase } from "./helpers.js"

describe("Categories", () => {
  let app: FastifyInstance
  let auth: Record<string, string>
  let accessToken: string

  beforeAll(async () => {
    app = await createTestServer()
  })

  beforeEach(async () => {
    await resetDatabase()
    const reg = await registerUser(app)
    accessToken = reg.accessToken
    auth = authHeaders(accessToken)
  })

  afterAll(async () => {
    await app.close()
  })

  it("lists the user's categories", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/v1/categories",
      headers: auth
    })
    expect(res.statusCode).toBe(200)
    const items = res.json().items
    expect(items.length).toBeGreaterThan(0)
    expect(items.every((c: { userId: string }) => !!c.userId)).toBe(true)
  })

  it("filters categories by type", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/v1/categories?type=INCOME",
      headers: auth
    })
    const items = res.json().items
    expect(items.length).toBeGreaterThan(0)
    expect(items.every((c: { type: string }) => c.type === "INCOME")).toBe(true)
  })

  it("creates a custom category", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/categories",
      headers: auth,
      payload: {
        name: "Pet Care",
        icon: "paw",
        color: "#b45309",
        type: "EXPENSE"
      }
    })
    expect(res.statusCode).toBe(201)
    expect(res.json().category.name).toBe("Pet Care")
    expect(res.json().category.isDefault).toBe(false)
  })

  it("rejects duplicate category names", async () => {
    const payload = { name: "Pet Care", type: "EXPENSE" }
    await app.inject({
      method: "POST",
      url: "/api/v1/categories",
      headers: auth,
      payload
    })
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/categories",
      headers: auth,
      payload
    })
    expect(res.statusCode).toBe(409)
  })

  it("updates a category", async () => {
    const created = await app.inject({
      method: "POST",
      url: "/api/v1/categories",
      headers: auth,
      payload: { name: "Pet Care", type: "EXPENSE" }
    })
    const { id } = created.json().category

    const res = await app.inject({
      method: "PATCH",
      url: `/api/v1/categories/${id}`,
      headers: auth,
      payload: { color: "#000000" }
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().category.color).toBe("#000000")
  })

  it("prevents deleting default categories", async () => {
    const catRes = await app.inject({
      method: "GET",
      url: "/api/v1/categories",
      headers: auth
    })
    const defaultCat = catRes.json().items.find((c: { isDefault: boolean }) => c.isDefault)
    const res = await app.inject({
      method: "DELETE",
      url: `/api/v1/categories/${defaultCat.id}`,
      headers: auth
    })
    expect(res.statusCode).toBe(403)
  })

  it("prevents deleting a category in use", async () => {
    const created = await app.inject({
      method: "POST",
      url: "/api/v1/categories",
      headers: auth,
      payload: { name: "Pet Care", type: "EXPENSE" }
    })
    const { id } = created.json().category

    await app.inject({
      method: "POST",
      url: "/api/v1/transactions",
      headers: auth,
      payload: { type: "EXPENSE", categoryId: id, amountCents: 100, date: "2026-08-01" }
    })

    const res = await app.inject({
      method: "DELETE",
      url: `/api/v1/categories/${id}`,
      headers: auth
    })
    expect(res.statusCode).toBe(409)
  })

  it("deletes an unused custom category", async () => {
    const created = await app.inject({
      method: "POST",
      url: "/api/v1/categories",
      headers: auth,
      payload: { name: "Pet Care", type: "EXPENSE" }
    })
    const { id } = created.json().category
    const res = await app.inject({
      method: "DELETE",
      url: `/api/v1/categories/${id}`,
      headers: auth
    })
    expect(res.statusCode).toBe(200)
  })
})
