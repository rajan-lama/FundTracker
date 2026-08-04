import type { FastifyInstance } from "fastify"
import { createTestServer, registerUser, authHeaders, resetDatabase } from "./helpers.js"

const MONTH = "2026-08"

describe("Summaries", () => {
  let app: FastifyInstance
  let auth: Record<string, string>
  let expenseCategoryId: string
  let incomeCategoryId: string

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
    incomeCategoryId = catRes
      .json()
      .items.find((c: { type: string }) => c.type === "INCOME").id
  })

  afterAll(async () => {
    await app.close()
  })

  const addTransaction = async (type: "INCOME" | "EXPENSE", amountCents: number, date: string) => {
    await app.inject({
      method: "POST",
      url: "/api/v1/transactions",
      headers: auth,
      payload: {
        type,
        categoryId: type === "INCOME" ? incomeCategoryId : expenseCategoryId,
        amountCents,
        date
      }
    })
  }

  describe("monthly", () => {
    it("computes income, expenses, and savings", async () => {
      await addTransaction("INCOME", 250000, "2026-08-01")
      await addTransaction("INCOME", 50000, "2026-08-15")
      await addTransaction("EXPENSE", 10000, "2026-08-02")
      await addTransaction("EXPENSE", 5000, "2026-08-20")

      const res = await app.inject({
        method: "GET",
        url: `/api/v1/summaries/monthly?month=${MONTH}`,
        headers: auth
      })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.incomeCents).toBe(300000)
      expect(body.expenseCents).toBe(15000)
      expect(body.savingsCents).toBe(285000)
      expect(body.transactionCount).toBe(4)
    })

    it("defaults to current month when omitted", async () => {
      const res = await app.inject({
        method: "GET",
        url: "/api/v1/summaries/monthly",
        headers: auth
      })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.incomeCents).toBe(0)
      expect(body.expenseCents).toBe(0)
    })
  })

  describe("by-category", () => {
    it("groups spending by category", async () => {
      await addTransaction("EXPENSE", 4000, "2026-08-01")
      await addTransaction("EXPENSE", 6000, "2026-08-05")
      await addTransaction("INCOME", 100000, "2026-08-02")

      const res = await app.inject({
        method: "GET",
        url: `/api/v1/summaries/by-category?month=${MONTH}`,
        headers: auth
      })
      const body = res.json()
      const expense = body.expense
      expect(expense).toHaveLength(1)
      expect(expense[0].totalCents).toBe(10000)
      expect(expense[0].transactionCount).toBe(2)
      expect(body.income[0].totalCents).toBe(100000)
    })
  })

  describe("trend", () => {
    it("returns a trend point per month", async () => {
      await addTransaction("INCOME", 250000, "2026-08-01")
      await addTransaction("EXPENSE", 10000, "2026-08-02")

      const res = await app.inject({
        method: "GET",
        url: "/api/v1/summaries/trend?months=3",
        headers: auth
      })
      const { points } = res.json()
      expect(points).toHaveLength(3)
      const current = points[points.length - 1]
      expect(current.incomeCents).toBe(250000)
      expect(current.expenseCents).toBe(10000)
    })
  })
})
