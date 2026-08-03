import { z } from "zod"

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),

  PORT: z.coerce.number().int().min(1).max(65535).default(4000),

  HOST: z.string().default("0.0.0.0"),

  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),

  JWT_ACCESS_SECRET: z
    .string()
    .min(16, "JWT_ACCESS_SECRET must be at least 16 characters"),

  JWT_REFRESH_SECRET: z
    .string()
    .min(16, "JWT_REFRESH_SECRET must be at least 16 characters"),

  JWT_ACCESS_TTL: z.string().default("15m"),

  JWT_REFRESH_TTL: z.string().default("7d"),

  CORS_ORIGINS: z
    .string()
    .default("http://localhost:5173,http://localhost:5174"),

  LOG_LEVEL: z
    .enum([
      "fatal",
      "error",
      "warn",
      "info",
      "debug",
      "trace",
      "silent",
    ])
    .default("info"),
  API_URL: z.string().url().default("http://localhost:4000"),
})

export type AppConfig = z.infer<typeof envSchema>

// export const loadConfig = (
//   env: NodeJS.ProcessEnv = process.env,
// ): AppConfig => {
//   const parsed = envSchema.safeParse(env)

//   console.log("Environment validation result:")
//   console.dir(parsed, {
//     depth: null,
//     colors: true,
//   })

//   if (!parsed.success) {
//     const details = parsed.error.issues
//       .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
//       .join("\n")

//     throw new Error(
//       `Invalid environment configuration:\n${details}`,
//     )
//   }

//   return parsed.data
// }

export const loadConfig = (
  env: NodeJS.ProcessEnv = process.env,
): AppConfig => {
  const parsed = envSchema.safeParse(env)

  if (!parsed.success) {
    console.error(
      "Environment validation issues:",
      parsed.error.issues,
    )

    const details = parsed.error.issues
      .map(
        (issue) =>
          `  - ${issue.path.join(".")}: ${issue.message}`,
      )
      .join("\n")

    throw new Error(
      `Invalid environment configuration:\n${details}`,
    )
  }

  return parsed.data
}

export const corsOrigins = (
  config: AppConfig,
): string[] =>
  config.CORS_ORIGINS.split(",")
    .map((s) => s.trim())
    .filter(Boolean)