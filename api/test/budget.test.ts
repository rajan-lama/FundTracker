import type { FastifyInstance } from "fastify"
import { createTestServer, registerUser, authHeaders, resetDatabase } from "./helpers.js"

const MONTH = "2026-08"

describe("Budgets", () => {
  let app: FastifyInstance
  let auth: Record<string, string>
  let expenseCategoryId: string

  beforeAll(async () => {
    app = await createTestServer()
  })

  beforeEach(async () => {
    await resetDatabase()
    const reg = await registerUser(app)
    auth = authHeaders(reg.accessToken)

    const catRes = await app.inject({
      method: "GET",
      url: "/api/v1/categories",
      headers: auth
    })
    expenseCategoryId = catRes
      .json()
      .items.find((c: { type: string }) => c.type === "EXPENSE").id
  })

  afterAll(async () => {
    await app.close()
  })

  const addExpense = async (categoryId: string, amountCents: number, date: string) => {
    await app.inject({
      method: "POST",
      url: "/api/v1/transactions",
      headers: auth,
      payload: { type: "EXPENSE", categoryId, amountCents, date }
    })
  }

  describe("set", () => {
    it("creates an overall monthly budget", async () => {
      const res = await app.inject({
        method: "PUT",
        url: "/api/v1/budgets",
        headers: auth,
        payload: { month: MONTH, amountCents: 200000 }
      })
      expect(res.statusCode).toBe(200)
      expect(res.json().budget.amountCents).toBe(200000)
      expect(res.json().budget.categoryId).toBeNull()
    })

    it("creates a category-specific budget", async () => {
      const res = await app.inject({
        method: "PUT",
        url: "/api/v1/budgets",
        headers: auth,
        payload: { month: MONTH, categoryId: expenseCategoryId, amountCents: 50000 }
      })
      expect(res.statusCode).toBe(200)
      expect(res.json().budget.categoryId).toBe(expenseCategoryId)
    })

    it("rejects a budget on an income category", async () => {
      const catRes = await app.inject({
        method: "GET",
        url: "/api/v1/categories",
        headers: auth
      })
      const incomeCategoryId = catRes
        .json()
        .items.find((c: { type: string }) => c.type === "INCOME").id

      const res = await app.inject({
        method: "PUT",
        url: "/api/v1/budgets",
        headers: auth,
        payload: { month: MONTH, categoryId: incomeCategoryId, amountCents: 50000 }
      })
      expect(res.statusCode).toBe(400)
    })

    it("upserts when setting again for same month", async () => {
      await app.inject({
        method: "PUT",
        url: "/api/v1/budgets",
        headers: auth,
        payload: { month: MONTH, amountCents: 200000 }
      })
      const res = await app.inject({
        method: "PUT",
        url: "/api/v1/budgets",
        headers: auth,
        payload: { month: MONTH, amountCents: 300000 }
      })
      expect(res.statusCode).toBe(200)
      expect(res.json().budget.amountCents).toBe(300000)

      const list = await app.inject({
        method: "GET",
        url: `/api/v1/budgets?month=${MONTH}`,
        headers: auth
      })
      expect(list.json().items).toHaveLength(1)
    })
  })

  describe("status", () => {
    it("reports spent vs budget", async () => {
      await app.inject({
        method: "PUT",
        url: "/api/v1/budgets",
        headers: auth,
        payload: { month: MONTH, amountCents: 100000 }
      })
      await addExpense(expenseCategoryId, 25000, "2026-08-05")

      const res = await app.inject({
        method: "GET",
        url: `/api/v1/budgets/status?month=${MONTH}`,
        headers: auth
      })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.overall.spentCents).toBe(25000)
      expect(body.overall.remainingCents).toBe(75000)
      expect(body.overall.usedPercent).toBe(25)
    })

    it("does not count income or other months toward budget", async () => {
      await app.inject({
        method: "PUT",
        url: "/api/v1/budgets",
        headers: auth,
        payload: { month: MONTH, amountCents: 100000 }
      })
      const catRes = await app.inject({
        method: "GET",
        url: "/api/v1/categories",
        headers: auth
      })
      const incomeCategoryId = catRes
        .json()
        .items.find((c: { type: string }) => c.type === "INCOME").id

      await addExpense(expenseCategoryId, 10000, "2026-08-01")
      await addExpense(expenseCategoryId, 5000, "2026-07-31")
      await app.inject({
        method: "POST",
        url: "/api/v1/transactions",
        headers: auth,
        payload: { type: "INCOME", categoryId: incomeCategoryId, amountCents: 999999, date: "2026-08-02" }
      })

      const res = await app.inject({
        method: "GET",
        url: `/api/v1/budgets/status?month=${MONTH}`,
        headers: auth
      })
      expect(res.json().overall.spentCents).toBe(10000)
    })
  })

  describe("delete", () => {
    it("deletes a budget", async () => {
      const created = await app.inject({
        method: "PUT",
        url: "/api/v1/budgets",
        headers: auth,
        payload: { month: MONTH, amountCents: 100000 }
      })
      const { id } = created.json().budget
      const res = await app.inject({
        method: "DELETE",
        url: `/api/v1/budgets/${id}`,
        headers: auth
      })
      expect(res.statusCode).toBe(200)

      const list = await app.inject({
        method: "GET",
        url: `/api/v1/budgets?month=${MONTH}`,
        headers: auth
      })
      expect(list.json().items).toHaveLength(0)
    })
  })
})
