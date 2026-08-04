import { defineConfig } from "vitest/config"

const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ??
  "postgresql://postgres:postgres@localhost:5432/finflow_test?schema=public"

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    setupFiles: ["test/setup.ts"],
    fileParallelism: false,
    hookTimeout: 60000,
    testTimeout: 60000,
    env: {
      NODE_ENV: "test",
      DATABASE_URL: testDatabaseUrl,
      JWT_ACCESS_SECRET: "test-access-secret-at-least-16-chars",
      JWT_REFRESH_SECRET: "test-refresh-secret-at-least-16-chars",
      JWT_ACCESS_TTL: "15m",
      JWT_REFRESH_TTL: "1d",
      CORS_ORIGINS: "http://localhost:5173",
      LOG_LEVEL: "silent"
    }
  }
})
