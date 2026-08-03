import type { z } from "zod"
import { AppError } from "./errors.js"

export const parse = <T extends z.ZodTypeAny>(
  schema: T,
  data: unknown
): z.output<T> => {
  const result = schema.safeParse(data)
  if (!result.success) {
    throw AppError.badRequest("Validation failed", result.error.flatten())
  }
  return result.data
}
