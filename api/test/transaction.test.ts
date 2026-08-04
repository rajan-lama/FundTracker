import type { FastifyInstance } from "fastify"
import { createTestServer, registerUser, authHeaders, resetDatabase } from "./helpers.js"

describe("Transactions", () => {
  let app: FastifyInstance
  let auth: Record<string, string>
  let accessToken: string
  let expenseCategoryId: string
  let incomeCategoryId: string

  beforeAll(async () => {
    app = await createTestServer()
  })

  beforeEach(async () => {
    await resetDatabase()
    const reg = await registerUser(app)
    accessToken = reg.accessToken
    auth = authHeaders(accessToken)

    const catRes = await app.inject({
      method: "GET",
      url: "/api/v1/categories",
      headers: auth
    })
    const cats = catRes.json().items
    expenseCategoryId = cats.find((c: { type: string }) => c.type === "EXPENSE").id
    incomeCategoryId = cats.find((c: { type: string }) => c.type === "INCOME").id
  })

  afterAll(async () => {
    await app.close()
  })

  const createTransaction = async (overrides: Record<string, unknown> = {}) => {
    return app.inject({
      method: "POST",
      url: "/api/v1/transactions",
      headers: auth,
      payload: {
        type: "EXPENSE",
        categoryId: expenseCategoryId,
        amountCents: 5000,
        note: "Lunch",
        date: "2026-08-01",
        ...overrides
      }
    })
  }

  describe("create", () => {
    it("creates an expense transaction", async () => {
      const res = await createTransaction()
      expect(res.statusCode).toBe(201)
      const { transaction } = res.json()
      expect(transaction.amountCents).toBe(5000)
      expect(transaction.type).toBe("EXPENSE")
      expect(transaction.category.name).toBeTruthy()
    })

    it("creates an income transaction", async () => {
      const res = await createTransaction({ type: "INCOME", categoryId: incomeCategoryId })
      expect(res.statusCode).toBe(201)
      expect(res.json().transaction.type).toBe("INCOME")
    })

    it("rejects amount of zero or negative", async () => {
      for (const amountCents of [0, -100]) {
        const res = await createTransaction({ amountCents })
        expect(res.statusCode).toBe(400)
      }
    })

    it("rejects fractional cents", async () => {
      const res = await createTransaction({ amountCents: 10.5 })
      expect(res.statusCode).toBe(400)
    })

    it("rejects mismatch between type and category type", async () => {
      const res = await createTransaction({ type: "INCOME", categoryId: expenseCategoryId })
      expect(res.statusCode).toBe(400)
    })

    it("rejects a category owned by another user", async () => {
      const other = await registerUser(app)
      const otherCats = await app.inject({
        method: "GET",
        url: "/api/v1/categories",
        headers: authHeaders(other.accessToken)
      })
      const otherCatId = otherCats.json().items[0].id

      const res = await app.inject({
        method: "POST",
        url: "/api/v1/transactions",
        headers: auth,
        payload: {
          type: "EXPENSE",
          categoryId: otherCatId,
          amountCents: 100,
          date: "2026-08-01"
        }
      })
      expect(res.statusCode).toBe(400)
    })

    it("rejects invalid date format", async () => {
      const res = await createTransaction({ date: "01/08/2026" })
      expect(res.statusCode).toBe(400)
    })

    it("is idempotent when the client re-sends the same x-client-uuid", async () => {
      const clientUuid = crypto.randomUUID()
      const headers = { ...auth, "x-client-uuid": clientUuid }
      const payload = {
        type: "EXPENSE",
        categoryId: expenseCategoryId,
        amountCents: 1234,
        note: "Retry me",
        date: "2026-08-02"
      }

      const first = await app.inject({
        method: "POST",
        url: "/api/v1/transactions",
        headers,
        payload
      })
      expect(first.statusCode).toBe(201)
      expect(first.json().transaction.id).toBe(clientUuid)

      const second = await app.inject({
        method: "POST",
        url: "/api/v1/transactions",
        headers,
        payload
      })
      expect(second.statusCode).toBe(201)
      expect(second.json().transaction.id).toBe(clientUuid)

      const list = await app.inject({
        method: "GET",
        url: "/api/v1/transactions",
        headers: auth
      })
      expect(list.json().total).toBe(1)
    })
  })

  describe("list", () => {
    it("lists transactions paginated", async () => {
      await createTransaction()
      await createTransaction({ amountCents: 2500 })
      const res = await app.inject({
        method: "GET",
        url: "/api/v1/transactions?page=1&pageSize=10",
        headers: auth
      })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.total).toBe(2)
      expect(body.items).toHaveLength(2)
      expect(body.items[0].amountCents).toBeGreaterThan(0)
    })

    it("filters by month", async () => {
      await createTransaction({ date: "2026-08-15" })
      await createTransaction({ date: "2026-07-15" })
      const res = await app.inject({
        method: "GET",
        url: "/api/v1/transactions?month=2026-08",
        headers: auth
      })
      expect(res.json().total).toBe(1)
    })

    it("does not leak other users' transactions", async () => {
      await createTransaction()
      const other = await registerUser(app)
      const res = await app.inject({
        method: "GET",
        url: "/api/v1/transactions",
        headers: authHeaders(other.accessToken)
      })
      expect(res.json().total).toBe(0)
    })
  })

  describe("update", () => {
    it("updates a transaction", async () => {
      const created = await createTransaction()
      const { transaction } = created.json()
      const res = await app.inject({
        method: "PATCH",
        url: `/api/v1/transactions/${transaction.id}`,
        headers: auth,
        payload: { amountCents: 7500, note: "Updated note" }
      })
      expect(res.statusCode).toBe(200)
      expect(res.json().transaction.amountCents).toBe(7500)
      expect(res.json().transaction.note).toBe("Updated note")
    })

    it("rejects updating another user's transaction", async () => {
      const created = await createTransaction()
      const { transaction } = created.json()
      const other = await registerUser(app)
      const res = await app.inject({
        method: "PATCH",
        url: `/api/v1/transactions/${transaction.id}`,
        headers: authHeaders(other.accessToken),
        payload: { amountCents: 100 }
      })
      expect(res.statusCode).toBe(404)
    })
  })

  describe("delete", () => {
    it("deletes a transaction", async () => {
      const created = await createTransaction()
      const { transaction } = created.json()
      const res = await app.inject({
        method: "DELETE",
        url: `/api/v1/transactions/${transaction.id}`,
        headers: auth
      })
      expect(res.statusCode).toBe(200)

      const list = await app.inject({
        method: "GET",
        url: "/api/v1/transactions",
        headers: auth
      })
      expect(list.json().total).toBe(0)
    })
  })
})
