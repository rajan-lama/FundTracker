export interface AppErrorOptions {
  statusCode: number
  error: string
  message: string
  details?: unknown
}

export class AppError extends Error {
  readonly statusCode: number
  readonly error: string
  readonly details?: unknown

  constructor(opts: AppErrorOptions) {
    super(opts.message)
    this.name = "AppError"
    this.statusCode = opts.statusCode
    this.error = opts.error
    this.details = opts.details
  }

  static badRequest(message: string, details?: unknown): AppError {
    return new AppError({ statusCode: 400, error: "BAD_REQUEST", message, details })
  }

  static unauthorized(message = "Authentication required"): AppError {
    return new AppError({ statusCode: 401, error: "UNAUTHORIZED", message })
  }

  static forbidden(message = "You do not have permission to perform this action"): AppError {
    return new AppError({ statusCode: 403, error: "FORBIDDEN", message })
  }

  static notFound(message = "Resource not found"): AppError {
    return new AppError({ statusCode: 404, error: "NOT_FOUND", message })
  }

  static conflict(message: string): AppError {
    return new AppError({ statusCode: 409, error: "CONFLICT", message })
  }
}

export const isAppError = (err: unknown): err is AppError =>
  err instanceof AppError
