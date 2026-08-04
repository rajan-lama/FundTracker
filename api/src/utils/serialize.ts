export const toJsonSafe = (value: unknown): unknown => {
  if (typeof value === "bigint") return Number(value)
  if (value instanceof Date) return value.toISOString()
  if (Array.isArray(value)) return value.map(toJsonSafe)
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {}
    for (const [key, entry] of Object.entries(value)) {
      out[key] = toJsonSafe(entry)
    }
    return out
  }
  return value
}

export const serialize = (value: unknown): unknown => toJsonSafe(value)
