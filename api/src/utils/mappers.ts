import type { User } from "@finflow/db"

export interface PublicUser {
  id: string
  email: string
  name: string
  role: User["role"]
  createdAt: Date
  updatedAt: Date
}

export const toPublicUser = (user: User): PublicUser => {
  const { passwordHash: _passwordHash, ...safe } = user
  return safe
}
