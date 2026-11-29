import { openMigratedDatabase } from './database.js'

const { sqlite, path } = openMigratedDatabase()
sqlite.close()
console.log(`SQLite 迁移完成（${path}）`)
