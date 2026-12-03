import type { FastifyInstance } from 'fastify'
import { readdirSync, rmSync } from 'node:fs'
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { configuredRemotes, fingerprint, maxBackupBytes, readRemote, RemoteConflict, remoteKinds, type RemoteKind, writeRemote } from './walletRemote.js'
import { shanghaiToday } from './walletSchedule.js'

const dailyPattern = /^hutao-\d{4}-\d{2}-\d{2}\.json$/
const recoveryPattern = /^before-restore-[0-9]{17}-[a-f0-9-]{36}\.json$/
const dailyName = () => `hutao-${shanghaiToday()}.json`

export function registerWalletArchives(app: FastifyInstance, databasePath: string, read: () => { revision: number; resources: unknown }) {
  const prefix = '/api/v1/wallet-archives'
  const directory = databasePath + '.backups'
  const preference = join(directory, 'automatic.json')
  const snapshot = (resources = read().resources) => JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), resources })
  let lastError = ''
  let task = Promise.resolve()

  async function atomicFile(path: string, content: string) {
    await mkdir(directory, { recursive: true, mode: 0o700 })
    const temp = join(directory, randomUUID() + '.tmp')
    try {
      await writeFile(temp, content, { mode: 0o600, flag: 'wx' })
      await rename(temp, path)
    } finally {
      await rm(temp, { force: true })
    }
  }

  async function readIfPresent(path: string) {
    try {
      return await readFile(path, 'utf8')
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
      throw error
    }
  }

  async function files(pattern = dailyPattern) {
    try {
      return (await readdir(directory)).filter(name => pattern.test(name)).sort().reverse()
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
      throw error
    }
  }

  const automatic = async () => (await readIfPresent(preference)) !== 'false'

  function serialize<T>(action: () => T | Promise<T>) {
    const next = task.then(action)
    task = next.then(() => undefined, () => undefined)
    return next
  }

  function backup(force: boolean) {
    return serialize(async () => {
      try {
        const name = dailyName()
        const existing = await files()
        if (!force && (!(await automatic()) || existing.includes(name))) return
        const content = snapshot()
        if (Buffer.byteLength(content) > maxBackupBytes) throw new Error('账本备份超过 30 MB。')
        await atomicFile(join(directory, name), content)
        const retained = [name, ...existing.filter(file => file !== name)].sort().reverse()
        for (const expired of retained.slice(14)) await rm(join(directory, expired), { force: true })
        lastError = ''
      } catch (error) {
        lastError = '无法写入或整理本地备份，请检查磁盘空间、文件权限和备份大小。'
        app.log.warn({ code: (error as NodeJS.ErrnoException).code }, lastError)
        if (force) throw new Error(lastError)
      }
    })
  }

  const status = async () => ({ automatic: await automatic(), files: await files(), recoveryFiles: await files(recoveryPattern), lastError, remotes: configuredRemotes() })
  let timer: NodeJS.Timeout | undefined
  app.addHook('onReady', async () => {
    await backup(false)
    timer = setInterval(() => void backup(false), 60_000).unref()
  })
  app.addHook('preClose', async () => {
    clearInterval(timer)
    await task
  })

  app.get(prefix, async (_request, reply) => reply.header('Cache-Control', 'no-store').send(await status()))
  app.put<{ Body: { automatic: boolean } }>(prefix, {
    schema: { body: { type: 'object', required: ['automatic'], additionalProperties: false, properties: { automatic: { type: 'boolean' } } } },
  }, async ({ body }) => {
    await serialize(() => atomicFile(preference, JSON.stringify(body.automatic)))
    if (body.automatic) await backup(false)
    return status()
  })
  app.post(`${prefix}/local`, async (_request, reply) => {
    try {
      await backup(true)
      return status()
    } catch {
      return reply.code(500).send({ message: lastError })
    }
  })
  app.get<{ Params: { name: string } }>(`${prefix}/local/:name`, async ({ params }, reply) => {
    if (!dailyPattern.test(params.name) && !recoveryPattern.test(params.name)) return reply.code(404).send({ message: '备份不存在。' })
    const file = await readIfPresent(join(directory, params.name))
    if (file === null) return reply.code(404).send({ message: '备份不存在。' })
    return reply.header('Cache-Control', 'no-store').header('Content-Disposition', `attachment; filename="${params.name}"`).type('application/json').send(file)
  })

  const remoteSchema = { params: { type: 'object', required: ['kind'], properties: { kind: { enum: [...remoteKinds] } } } }
  app.get<{ Params: { kind: RemoteKind } }>(`${prefix}/remote/:kind`, { schema: remoteSchema },
    async ({ params }, reply) => {
      try {
        const file = await readRemote(params.kind)
        return reply.header('Cache-Control', 'no-store').send({
          fingerprint: fingerprint(file), content: file?.content ?? null,
        })
      } catch (error) {
        return reply.code(502).send({ message: (error as Error).message })
      }
    },
  )
  app.put<{ Params: { kind: RemoteKind }; Body: { fingerprint: string | null; revision: number } }>(
    `${prefix}/remote/:kind`, { schema: { ...remoteSchema, body: {
      type: 'object', additionalProperties: false, required: ['fingerprint', 'revision'], properties: {
        fingerprint: { anyOf: [{ type: 'null' }, { type: 'string', pattern: '^[a-f0-9]{64}$' }] },
        revision: { type: 'integer', minimum: 0 },
      },
    } } }, async ({ params, body }, reply) => {
      try {
        const current = read()
        if (current.revision !== body.revision) return reply.code(409).send({ message: '本地账本已变化，请重新检查后再上传。' })
        await writeRemote(params.kind, JSON.stringify({
          version: 1, exportedAt: new Date().toISOString(), resources: current.resources,
        }), body.fingerprint)
        return { uploaded: true }
      } catch (error) {
        return reply.code(error instanceof RemoteConflict ? 409 : 502).send({ message: (error as Error).message })
      }
    },
  )

  async function saveRecovery(resources: unknown) {
    const content = snapshot(resources)
    if (Buffer.byteLength(content) > maxBackupBytes) throw new Error('当前账本超过 30 MB，无法创建恢复前备份。')
    const stamp = new Date().toISOString().replace(/\D/g, '')
    await atomicFile(join(directory, `before-restore-${stamp}-${randomUUID()}.json`), content)
    const existing = await files(recoveryPattern)
    for (const expired of existing.slice(14)) await rm(join(directory, expired), { force: true })
  }

  function clearLocalBackups() {
    let names: string[]
    try {
      names = readdirSync(directory)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return
      throw error
    }
    for (const name of names) {
      if (dailyPattern.test(name) || recoveryPattern.test(name) || /^[a-f0-9-]{36}\.tmp$/.test(name)) {
        rmSync(join(directory, name), { force: true })
      }
    }
    lastError = ''
  }

  return { saveRecovery, clearLocalBackups, serialize }
}
