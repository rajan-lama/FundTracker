import type { PrismaClient, User } from "@finflow/db"
import {
  verifyPassword,
  hashPassword,
  signAccessToken,
  signRefreshToken,
  verifyToken,
  generateRefreshTokenId,
  sha256
} from "@finflow/security"
import type { RegisterInput, LoginInput, ChangePasswordInput, UpdateProfileInput } from "@finflow/validation"
import { AppError } from "../utils/errors.js"

const DEFAULT_CATEGORIES = [
  { name: "Salary", icon: "briefcase", color: "#16a34a", type: "INCOME" },
  { name: "Freelance", icon: "code", color: "#0ea5e9", type: "INCOME" },
  { name: "Investments", icon: "trending-up", color: "#8b5cf6", type: "INCOME" },
  { name: "Other Income", icon: "plus-circle", color: "#64748b", type: "INCOME" },
  { name: "Groceries", icon: "shopping-cart", color: "#f59e0b", type: "EXPENSE" },
  { name: "Dining", icon: "coffee", color: "#ef4444", type: "EXPENSE" },
  { name: "Transport", icon: "car", color: "#3b82f6", type: "EXPENSE" },
  { name: "Rent", icon: "home", color: "#10b981", type: "EXPENSE" },
  { name: "Utilities", icon: "zap", color: "#eab308", type: "EXPENSE" },
  { name: "Health", icon: "heart", color: "#ec4899", type: "EXPENSE" },
  { name: "Entertainment", icon: "film", color: "#a855f7", type: "EXPENSE" },
  { name: "Shopping", icon: "shopping-bag", color: "#f97316", type: "EXPENSE" },
  { name: "Travel", icon: "plane", color: "#06b6d4", type: "EXPENSE" },
  { name: "Education", icon: "book", color: "#6366f1", type: "EXPENSE" }
] as const

type TransactionTypeLiteral = (typeof DEFAULT_CATEGORIES)[number]["type"]

export interface TokenContext {
  accessSecret: string
  refreshSecret: string
  accessTtl: string
  refreshTtl: string
}

interface AuthDeps {
  prisma: PrismaClient
  tokens: TokenContext
}

export interface AuthResult {
  user: User
  accessToken: string
  refreshToken: string
}

export interface AuthService {
  register: (input: RegisterInput) => Promise<AuthResult>
  login: (input: LoginInput) => Promise<AuthResult>
  refresh: (refreshToken: string) => Promise<AuthResult>
  logout: (refreshToken: string) => Promise<void>
  changePassword: (userId: string, input: ChangePasswordInput) => Promise<void>
  updateProfile: (userId: string, input: UpdateProfileInput) => Promise<User>
  getProfile: (userId: string) => Promise<User>
}

const createDefaultCategories = (
  prisma: PrismaClient,
  userId: string,
  types: readonly { name: string; icon: string; color: string; type: TransactionTypeLiteral }[]
) =>
  prisma.category.createMany({
    data: types.map((c) => ({
      userId,
      name: c.name,
      icon: c.icon,
      color: c.color,
      type: c.type as "INCOME" | "EXPENSE",
      isDefault: true
    }))
  })

export const createAuthService = ({ prisma, tokens }: AuthDeps): AuthService => {
  const issueTokens = async (userId: string, email: string, role: string) => {
    const jti = generateRefreshTokenId()
    const refreshToken = signRefreshToken(
      { sub: userId, jti },
      tokens.refreshSecret,
      tokens.refreshTtl
    )

    const ttlSeconds = parseTtl(tokens.refreshTtl)
    await prisma.session.create({
      data: {
        userId,
        tokenHash: sha256(refreshToken),
        expiresAt: new Date(Date.now() + ttlSeconds * 1000)
      }
    })

    const accessToken = signAccessToken(
      { sub: userId, email, role },
      tokens.accessSecret,
      tokens.accessTtl
    )

    return { accessToken, refreshToken }
  }

  const register = async (input: RegisterInput) => {
    const existing = await prisma.user.findUnique({ where: { email: input.email } })
    if (existing) {
      throw AppError.conflict("An account with this email already exists")
    }

    const passwordHash = await hashPassword(input.password)
    const user = await prisma.user.create({
      data: {
        email: input.email,
        name: input.name,
        passwordHash
      }
    })

    await createDefaultCategories(prisma, user.id, DEFAULT_CATEGORIES)

    const tokensResult = await issueTokens(user.id, user.email, user.role)
    return { user, ...tokensResult }
  }

  const login = async (input: LoginInput) => {
    const user = await prisma.user.findUnique({ where: { email: input.email } })
    if (!user) {
      throw AppError.unauthorized("Invalid email or password")
    }

    const valid = await verifyPassword(input.password, user.passwordHash)
    if (!valid) {
      throw AppError.unauthorized("Invalid email or password")
    }

    const tokensResult = await issueTokens(user.id, user.email, user.role)
    return { user, ...tokensResult }
  }

  const refresh = async (refreshToken: string) => {
    let payload: { sub: string; jti: string; type?: string }
    try {
      payload = verifyToken<{ sub: string; jti: string; type?: string }>(
        refreshToken,
        tokens.refreshSecret
      )
    } catch {
      throw AppError.unauthorized("Invalid or expired refresh token")
    }

    if (payload.type !== "refresh") {
      throw AppError.unauthorized("Invalid refresh token")
    }

    const session = await prisma.session.findUnique({
      where: { tokenHash: sha256(refreshToken) }
    })

    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      throw AppError.unauthorized("Invalid or expired refresh token")
    }

    const user = await prisma.user.findUnique({ where: { id: payload.sub } })
    if (!user) {
      throw AppError.unauthorized("Account no longer exists")
    }

    await prisma.session.update({
      where: { id: session.id },
      data: { revokedAt: new Date() }
    })

    const tokensResult = await issueTokens(user.id, user.email, user.role)
    return { user, ...tokensResult }
  }

  const logout = async (refreshToken: string) => {
    const session = await prisma.session.findUnique({
      where: { tokenHash: sha256(refreshToken) }
    })
    if (session) {
      await prisma.session.update({
        where: { id: session.id },
        data: { revokedAt: new Date() }
      })
    }
  }

  const changePassword = async (
    userId: string,
    input: ChangePasswordInput
  ) => {
    const user = await prisma.user.findUnique({ where: { id: userId } })
    if (!user) {
      throw AppError.notFound("User not found")
    }

    const valid = await verifyPassword(input.currentPassword, user.passwordHash)
    if (!valid) {
      throw AppError.badRequest("Current password is incorrect")
    }

    const passwordHash = await hashPassword(input.newPassword)
    await prisma.user.update({ where: { id: userId }, data: { passwordHash } })

    await prisma.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() }
    })
  }

  const updateProfile = async (userId: string, input: UpdateProfileInput) => {
    const user = await prisma.user.update({
      where: { id: userId },
      data: { name: input.name }
    })
    return user
  }

  const getProfile = async (userId: string) => {
    const user = await prisma.user.findUnique({ where: { id: userId } })
    if (!user) {
      throw AppError.notFound("User not found")
    }
    return user
  }

  return {
    register,
    login,
    refresh,
    logout,
    changePassword,
    updateProfile,
    getProfile
  }
}

const parseTtl = (ttl: string): number => {
  const match = /^(\d+)(s|m|h|d)$/.exec(ttl)
  if (!match) throw new Error(`Invalid TTL: ${ttl}`)
  const value = Number(match[1])
  const unit = match[2]
  const seconds = {
    s: value,
    m: value * 60,
    h: value * 3600,
    d: value * 86400
  }[unit as "s" | "m" | "h" | "d"]
  return seconds
}
