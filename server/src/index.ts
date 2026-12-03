import Fastify from 'fastify'
import { registerWalletRoutes } from './wallet.js'
import { registerExchangeRates } from './exchangeRates.js'
import { openMigratedDatabase } from './db/database.js'

const app = Fastify({ logger: true, ajv: { customOptions: { removeAdditional: false, coerceTypes: false } } })

async function closeServer() {
  try {
    await app.close()
  } catch (error) {
    app.log.error({ err: error }, 'Fastify 关闭失败')
    process.exitCode = 1
  }
}

try {
  const port = Number(process.env.HUTAO_API_PORT || 3000)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('HUTAO_API_PORT 必须是 1 到 65535 的整数')
  }

  const { sqlite, path } = openMigratedDatabase()
  app.addHook('onClose', async () => {
    sqlite.close()
  })
  const refreshAfterReset = registerExchangeRates(app, sqlite)
  registerWalletRoutes(app, sqlite, refreshAfterReset, path)
  app.log.info({ databasePath: path }, 'SQLite 已就绪')

  await app.listen({ host: '127.0.0.1', port })
  process.once('SIGINT', closeServer)
  process.once('SIGTERM', closeServer)
} catch (error) {
  app.log.error({ err: error }, 'Fastify 启动失败')
  process.exitCode = 1
  await closeServer()
}
