import "dotenv/config"
import { buildServer } from "./server.js"
import { loadConfig } from "./config.js"

const start = async () => {
  const config = loadConfig()
  const app = buildServer()

  try {
    await app.listen({ port: config.PORT, host: config.HOST })
    app.log.info(`API listening on http://${config.HOST}:${config.PORT}`)
  } catch (err) {
    app.log.error(err)
    process.exit(1)
  }
}

start()
