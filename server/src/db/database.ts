import { mkdirSync, realpathSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'

const serverRoot = fileURLToPath(new URL('../../', import.meta.url))
const migrationsFolder = resolve(serverRoot, 'drizzle')

function migrateDatabase(sqlite: Database.Database, path: string) {
  const lock = new Database(`${realpathSync(path)}.migration-lock`, { timeout: 30_000 })

  try {
    // Drizzle reads the migration history before opening its own transaction.
    lock.transaction(() => {
      sqlite.pragma('journal_mode = WAL')
      sqlite.pragma('foreign_keys = ON')
      migrate(drizzle(sqlite), { migrationsFolder })
    }).immediate()
  } finally {
    lock.close()
  }
}

export function openMigratedDatabase(customPath?: string) {
  const path = resolve(serverRoot, customPath || process.env.HUTAO_DB_PATH || 'data/hutao.sqlite')
  let sqlite: Database.Database | undefined

  try {
    mkdirSync(dirname(path), { recursive: true })
    sqlite = new Database(path)
    migrateDatabase(sqlite, path)

    return { sqlite, path }
  } catch (error) {
    sqlite?.close()
    throw new Error(`SQLite 初始化失败（${path}）`, { cause: error })
  }
}
