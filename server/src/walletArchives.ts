import type { FastifyInstance } from 'fastify'
import { readdirSync, rmSync } from 'node:fs'
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import {
  autoSyncModes,
  isRemoteBackupName,
  listRemoteBackups,
  maxBackupBytes,
  maxBackupVersions,
  normalizeSftpInput,
  normalizeWebDavInput,
  readRemoteBackup,
  remoteKinds,
  resolveSftp,
  resolveWebDav,
  testRemoteConnection,
  uploadRemoteBackup,
  type AutoSyncMode,
  type RemoteKind,
  type StoredSftpConfig,
  type StoredWebDavConfig,
} from './walletRemote.js'
import { shanghaiToday } from './walletSchedule.js'

const dailyPattern = /^hutao-\d{4}-\d{2}-\d{2}\.json$/
const recoveryPattern = /^before-restore-[0-9]{17}-[a-f0-9-]{36}\.json$/
const dailyName = () => `hutao-${shanghaiToday()}.json`

interface RemoteSyncSettings {
  webdav: { autoSync: AutoSyncMode; config: StoredWebDavConfig | null }
  sftp: { autoSync: AutoSyncMode; config: StoredSftpConfig | null }
}

interface RemoteChannelState {
  lastSyncedAt: string | null
  lastSyncedDay: string | null
  lastSyncedRevision: number | null
  lastSyncedFile: string | null
  lastError: string
}

type RemoteSyncStates = Record<RemoteKind, RemoteChannelState>

export interface WalletArchivesOptions {
  changeDebounceMs?: number
  pollIntervalMs?: number
  retryCooldownMs?: number
}

function defaultSettings(): RemoteSyncSettings {
  return {
    webdav: { autoSync: 'off', config: null },
    sftp: { autoSync: 'off', config: null },
  }
}

function defaultChannelState(): RemoteChannelState {
  return {
    lastSyncedAt: null,
    lastSyncedDay: null,
    lastSyncedRevision: null,
    lastSyncedFile: null,
    lastError: '',
  }
}

function defaultStates(): RemoteSyncStates {
  return {
    webdav: defaultChannelState(),
    sftp: defaultChannelState(),
  }
}

function isAutoSyncMode(value: unknown): value is AutoSyncMode {
  return typeof value === 'string' && (autoSyncModes as readonly string[]).includes(value)
}

function remoteDestination(config: StoredWebDavConfig | StoredSftpConfig | null) {
  if (!config) return null
  if ('url' in config) {
    const url = new URL(config.url)
    url.pathname = url.pathname.replace(/\/?$/, '/')
    return JSON.stringify([url.href, config.username])
  }
  return JSON.stringify([config.host.toLowerCase(), config.port, config.user, config.directory])
}

export function registerWalletArchives(
  app: FastifyInstance,
  databasePath: string,
  read: () => { revision: number; resources: unknown },
  options: WalletArchivesOptions = {},
) {
  const prefix = '/api/v1/wallet-archives'
  const directory = databasePath + '.backups'
  const preference = join(directory, 'automatic.json')
  const remoteConfigPath = join(directory, 'remote-sync.json')
  const remoteStatePath = join(directory, 'remote-sync-state.json')
  const changeDebounceMs = options.changeDebounceMs ?? 30_000
  const pollIntervalMs = options.pollIntervalMs ?? 60_000
  const retryCooldownMs = options.retryCooldownMs ?? 5 * 60_000

  const snapshot = (resources = read().resources) =>
    JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), resources })

  let lastError = ''
  let task = Promise.resolve()
  let settingsCache: RemoteSyncSettings | null = null
  let statesCache: RemoteSyncStates | null = null
  let closed = false

  const syncing: Record<RemoteKind, boolean> = { webdav: false, sftp: false }
  const lastAttemptMs: Record<RemoteKind, number> = { webdav: 0, sftp: 0 }
  const remoteTasks: Record<RemoteKind, Promise<unknown>> = {
    webdav: Promise.resolve(),
    sftp: Promise.resolve(),
  }
  const activeChecks = new Set<Promise<void>>()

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

  function serializeRemote<T>(kind: RemoteKind, action: () => Promise<T>): Promise<T> {
    const next = remoteTasks[kind].then(action)
    remoteTasks[kind] = next.then(() => undefined, () => undefined)
    return next
  }

  async function loadSettings(): Promise<RemoteSyncSettings> {
    if (settingsCache) return settingsCache
    const raw = await readIfPresent(remoteConfigPath)
    const loaded = defaultSettings()
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as Partial<RemoteSyncSettings>
        if (parsed.webdav) {
          if (isAutoSyncMode(parsed.webdav.autoSync)) loaded.webdav.autoSync = parsed.webdav.autoSync
          if (parsed.webdav.config && typeof parsed.webdav.config === 'object') {
            loaded.webdav.config = normalizeWebDavInput({
              url: String(parsed.webdav.config.url ?? ''),
              username: String(parsed.webdav.config.username ?? ''),
              password: String(parsed.webdav.config.password ?? ''),
            })
          }
        }
        if (parsed.sftp) {
          if (isAutoSyncMode(parsed.sftp.autoSync)) loaded.sftp.autoSync = parsed.sftp.autoSync
          if (parsed.sftp.config && typeof parsed.sftp.config === 'object') {
            loaded.sftp.config = normalizeSftpInput({
              host: String(parsed.sftp.config.host ?? ''),
              port: Number(parsed.sftp.config.port ?? 22),
              user: String(parsed.sftp.config.user ?? ''),
              directory: String(parsed.sftp.config.directory ?? ''),
              identity: String(parsed.sftp.config.identity ?? ''),
              knownHosts: String(parsed.sftp.config.knownHosts ?? ''),
            })
          }
        }
      } catch {
        app.log.warn('读取 remote-sync.json 失败，已回退默认远端同步配置。')
      }
    }
    settingsCache = loaded
    return loaded
  }

  async function saveSettings(next: RemoteSyncSettings) {
    await atomicFile(remoteConfigPath, JSON.stringify(next, null, 2))
    settingsCache = next
  }

  async function loadStates(): Promise<RemoteSyncStates> {
    if (statesCache) return statesCache
    const raw = await readIfPresent(remoteStatePath)
    const loaded = defaultStates()
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as Partial<RemoteSyncStates>
        for (const kind of remoteKinds) {
          const item = parsed[kind]
          if (!item || typeof item !== 'object') continue
          loaded[kind] = {
            lastSyncedAt: typeof item.lastSyncedAt === 'string' ? item.lastSyncedAt : null,
            lastSyncedDay: typeof item.lastSyncedDay === 'string' ? item.lastSyncedDay : null,
            lastSyncedRevision: typeof item.lastSyncedRevision === 'number' ? item.lastSyncedRevision : null,
            lastSyncedFile: typeof item.lastSyncedFile === 'string' ? item.lastSyncedFile : null,
            lastError: typeof item.lastError === 'string' ? item.lastError : '',
          }
        }
      } catch {
        // ignore broken state file
      }
    }
    statesCache = loaded
    return loaded
  }

  async function saveStates(next: RemoteSyncStates, requirePersistence = false) {
    const write = atomicFile(remoteStatePath, JSON.stringify(next, null, 2))
    if (requirePersistence) await write
    else await write.catch(() => undefined)
    statesCache = next
  }

  function resolveChannel(settings: RemoteSyncSettings, kind: RemoteKind) {
    if (kind === 'webdav') return resolveWebDav(settings.webdav.config)
    return resolveSftp(settings.sftp.config)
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
        for (const expired of retained.slice(maxBackupVersions)) await rm(join(directory, expired), { force: true })
        lastError = ''
      } catch (error) {
        lastError = '无法写入或整理本地备份，请检查磁盘空间、文件权限和备份大小。'
        app.log.warn({ code: (error as NodeJS.ErrnoException).code }, lastError)
        if (force) throw new Error(lastError)
      }
    })
  }

  async function syncRemote(kind: RemoteKind, manual: boolean) {
    return serializeRemote(kind, async () => {
      const settings = await loadSettings()
      const states = await loadStates()
      const resolved = resolveChannel(settings, kind)
      if (!manual && (settings[kind].autoSync === 'off' || !resolved.raw)) return null
      if (!resolved.raw) {
        throw new Error(`尚未配置 ${kind === 'webdav' ? 'WebDAV' : 'SFTP'} 连接信息。`)
      }
      const current = read()
      if (!manual && states[kind].lastSyncedRevision === current.revision && states[kind].lastSyncedAt) {
        return null
      }
      syncing[kind] = true
      lastAttemptMs[kind] = Date.now()
      try {
        const content = snapshot(current.resources)
        const result = await uploadRemoteBackup(kind, resolved.raw, content, { retain: maxBackupVersions })
        await serialize(async () => {
          states[kind] = {
            lastSyncedAt: new Date().toISOString(),
            lastSyncedDay: shanghaiToday(),
            lastSyncedRevision: current.revision,
            lastSyncedFile: result.fileName,
            lastError: '',
          }
          await saveStates(states)
        })
        return result
      } catch (error) {
        const message = error instanceof Error ? error.message : '远端同步失败。'
        await serialize(async () => {
          states[kind] = { ...states[kind], lastError: message }
          await saveStates(states)
        })
        app.log.warn({ kind, err: message }, '远端自动同步失败')
        if (manual) throw new Error(message)
        return null
      } finally {
        syncing[kind] = false
      }
    })
  }

  async function runScheduledRemoteChecks(trigger: 'poll' | 'change' | 'config') {
    if (closed) return
    const settings = await loadSettings()
    if (closed) return
    const states = await loadStates()
    if (closed) return
    const currentRevision = read().revision
    const now = Date.now()
    const today = shanghaiToday()

    for (const kind of remoteKinds) {
      if (closed) return
      const mode = settings[kind].autoSync
      if (mode === 'off') continue
      const resolved = resolveChannel(settings, kind)
      if (!resolved.raw || syncing[kind]) continue

      const state = states[kind]
      const hasUnsyncedChange = state.lastSyncedRevision !== currentRevision || !state.lastSyncedAt
      if (!hasUnsyncedChange) continue

      const inCooldown = Boolean(state.lastError) && now - lastAttemptMs[kind] < retryCooldownMs
      if (trigger === 'poll' && inCooldown) continue

      let due = false
      if (mode === 'change') {
        // 轮询补传上传期间错过的变更，也能在重启后补传，且避开仍在防抖的变更。
        due = trigger !== 'poll' || !changeTimer
      } else if (mode === 'hourly') {
        const lastMs = state.lastSyncedAt ? Date.parse(state.lastSyncedAt) : 0
        due = !state.lastSyncedAt || Number.isNaN(lastMs) || now - lastMs >= 60 * 60 * 1000
      } else if (mode === 'daily') {
        due = state.lastSyncedDay !== today
      }

      if (due) {
        void syncRemote(kind, false)
      }
    }
  }

  function scheduleRemoteCheck(trigger: 'poll' | 'change' | 'config') {
    if (closed) return
    const check = runScheduledRemoteChecks(trigger).finally(() => activeChecks.delete(check))
    activeChecks.add(check)
  }

  let changeTimer: NodeJS.Timeout | undefined
  function notifyDataChanged() {
    if (closed) return
    if (changeTimer) clearTimeout(changeTimer)
    changeTimer = setTimeout(() => {
      changeTimer = undefined
      scheduleRemoteCheck('change')
    }, changeDebounceMs)
    changeTimer.unref()
  }

  const status = async () => {
    const settings = await loadSettings()
    const states = await loadStates()
    const webdav = resolveWebDav(settings.webdav.config)
    const sftp = resolveSftp(settings.sftp.config)
    return {
      retentionCount: maxBackupVersions,
      automatic: await automatic(),
      files: await files(),
      recoveryFiles: await files(recoveryPattern),
      lastError,
      remotes: {
        webdav: {
          configured: Boolean(webdav.raw),
          source: webdav.source,
          autoSync: settings.webdav.autoSync,
          syncing: syncing.webdav,
          lastSyncedAt: states.webdav.lastSyncedAt,
          lastSyncedFile: states.webdav.lastSyncedFile,
          lastError: states.webdav.lastError,
          config: webdav.publicConfig,
        },
        sftp: {
          configured: Boolean(sftp.raw),
          source: sftp.source,
          autoSync: settings.sftp.autoSync,
          syncing: syncing.sftp,
          lastSyncedAt: states.sftp.lastSyncedAt,
          lastSyncedFile: states.sftp.lastSyncedFile,
          lastError: states.sftp.lastError,
          config: sftp.publicConfig,
        },
      },
    }
  }

  let timer: NodeJS.Timeout | undefined
  app.addHook('onReady', async () => {
    await backup(false)
    scheduleRemoteCheck('poll')
    timer = setInterval(() => {
      void backup(false)
      scheduleRemoteCheck('poll')
    }, pollIntervalMs).unref()
  })
  app.addHook('preClose', async () => {
    closed = true
    clearInterval(timer)
    if (changeTimer) clearTimeout(changeTimer)
    await task
    await Promise.all([...activeChecks])
    await Promise.all([remoteTasks.webdav, remoteTasks.sftp])
  })

  app.get(prefix, async (_request, reply) => reply.header('Cache-Control', 'no-store').send(await status()))

  app.put<{ Body: { automatic: boolean } }>(prefix, {
    schema: {
      body: {
        type: 'object',
        required: ['automatic'],
        additionalProperties: false,
        properties: { automatic: { type: 'boolean' } },
      },
    },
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
    if (!dailyPattern.test(params.name) && !recoveryPattern.test(params.name)) {
      return reply.code(404).send({ message: '备份不存在。' })
    }
    const file = await readIfPresent(join(directory, params.name))
    if (file === null) return reply.code(404).send({ message: '备份不存在。' })
    return reply
      .header('Cache-Control', 'no-store')
      .header('Content-Disposition', `attachment; filename="${params.name}"`)
      .type('application/json')
      .send(file)
  })

  const remoteKindSchema = {
    params: { type: 'object', required: ['kind'], properties: { kind: { enum: [...remoteKinds] } } },
  }

  function buildCandidateConfig(
    kind: RemoteKind,
    settings: RemoteSyncSettings,
    rawConfig: Record<string, unknown>,
    keepPassword?: boolean,
  ): StoredWebDavConfig | StoredSftpConfig {
    if (kind === 'webdav') {
      const existing = resolveWebDav(settings.webdav.config).raw
      const inputPassword = typeof rawConfig.password === 'string' ? rawConfig.password : ''
      const password = inputPassword || (keepPassword ? (existing?.password ?? '') : '')
      return normalizeWebDavInput({
        url: typeof rawConfig.url === 'string' ? rawConfig.url : '',
        username: typeof rawConfig.username === 'string' ? rawConfig.username : '',
        password,
      })
    }
    return normalizeSftpInput({
      host: typeof rawConfig.host === 'string' ? rawConfig.host : '',
      port: Number(rawConfig.port ?? 22),
      user: typeof rawConfig.user === 'string' ? rawConfig.user : '',
      directory: typeof rawConfig.directory === 'string' ? rawConfig.directory : '',
      identity: typeof rawConfig.identity === 'string' ? rawConfig.identity : '',
      knownHosts: typeof rawConfig.knownHosts === 'string' ? rawConfig.knownHosts : '',
    })
  }

  app.put<{
    Params: { kind: RemoteKind }
    Body: {
      autoSync?: AutoSyncMode
      config?: Record<string, unknown>
      keepPassword?: boolean
      clearConfig?: boolean
    }
  }>(`${prefix}/remote/:kind/config`, {
    schema: {
      ...remoteKindSchema,
      body: {
        type: 'object',
        additionalProperties: false,
        properties: {
          autoSync: { enum: [...autoSyncModes] },
          config: { type: 'object' },
          keepPassword: { type: 'boolean' },
          clearConfig: { type: 'boolean' },
        },
      },
    },
  }, async ({ params, body }, reply) => {
    try {
      await serializeRemote(params.kind, () => serialize(async () => {
        const settings = await loadSettings()
        const next: RemoteSyncSettings = {
          webdav: { autoSync: settings.webdav.autoSync, config: settings.webdav.config ? { ...settings.webdav.config } : null },
          sftp: { autoSync: settings.sftp.autoSync, config: settings.sftp.config ? { ...settings.sftp.config } : null },
        }
        if (body.clearConfig) {
          next[params.kind].config = null
          if (!resolveChannel(next, params.kind).raw) {
            next[params.kind].autoSync = 'off'
          }
        } else if (body.config) {
          const validated = buildCandidateConfig(params.kind, settings, body.config, body.keepPassword)
          if (params.kind === 'webdav') next.webdav.config = validated as StoredWebDavConfig
          else next.sftp.config = validated as StoredSftpConfig
        }
        if (body.autoSync !== undefined) {
          if (body.autoSync !== 'off' && !resolveChannel(next, params.kind).raw) {
            throw new Error(`请先配置 ${params.kind === 'webdav' ? 'WebDAV' : 'SFTP'} 连接信息后再开启自动同步。`)
          }
          next[params.kind].autoSync = body.autoSync
        }
        const states = await loadStates()
        const destinationChanged = remoteDestination(resolveChannel(settings, params.kind).raw)
          !== remoteDestination(resolveChannel(next, params.kind).raw)
        if (destinationChanged) {
          const previousState = states[params.kind]
          states[params.kind] = defaultChannelState()
          try {
            await saveStates(states, true)
          } catch (error) {
            states[params.kind] = previousState
            throw error
          }
          lastAttemptMs[params.kind] = 0
        }
        await saveSettings(next)
        if (!destinationChanged) {
          states[params.kind].lastError = ''
          await saveStates(states)
        }
      }))
      scheduleRemoteCheck('config')
      return await status()
    } catch (error) {
      return reply.code(400).send({ message: (error as Error).message })
    }
  })

  app.post<{
    Params: { kind: RemoteKind }
    Body?: { config?: Record<string, unknown>; keepPassword?: boolean }
  }>(`${prefix}/remote/:kind/test`, {
    schema: {
      ...remoteKindSchema,
      body: {
        type: 'object',
        additionalProperties: false,
        properties: {
          config: { type: 'object' },
          keepPassword: { type: 'boolean' },
        },
      },
    },
  }, async ({ params, body }, reply) => {
    try {
      const settings = await loadSettings()
      const candidate = body?.config
        ? buildCandidateConfig(params.kind, settings, body.config, body.keepPassword)
        : resolveChannel(settings, params.kind).raw
      const result = await testRemoteConnection(params.kind, candidate)
      return {
        ok: true,
        count: result.count,
        message: result.count > 0
          ? `连接成功，远端已有 ${result.count} 份历史备份。`
          : '连接成功，远端目录可读写（当前暂无备份）。',
      }
    } catch (error) {
      return reply.code(502).send({ message: (error as Error).message })
    }
  })

  app.get<{ Params: { kind: RemoteKind } }>(`${prefix}/remote/:kind/backups`, {
    schema: remoteKindSchema,
  }, async ({ params }, reply) => {
    try {
      const settings = await loadSettings()
      const resolved = resolveChannel(settings, params.kind)
      const backups = await listRemoteBackups(params.kind, resolved.raw)
      return reply.header('Cache-Control', 'no-store').send({ backups })
    } catch (error) {
      return reply.code(502).send({ message: (error as Error).message })
    }
  })

  app.get<{ Params: { kind: RemoteKind; name: string } }>(`${prefix}/remote/:kind/backups/:name`, {
    schema: {
      params: {
        type: 'object',
        required: ['kind', 'name'],
        properties: { kind: { enum: [...remoteKinds] }, name: { type: 'string', minLength: 1 } },
      },
    },
  }, async ({ params }, reply) => {
    if (!isRemoteBackupName(params.name)) {
      return reply.code(404).send({ message: '备份不存在。' })
    }
    try {
      const settings = await loadSettings()
      const resolved = resolveChannel(settings, params.kind)
      const content = await readRemoteBackup(params.kind, resolved.raw, params.name)
      return reply.header('Cache-Control', 'no-store').send({ name: params.name, content })
    } catch (error) {
      return reply.code(502).send({ message: (error as Error).message })
    }
  })

  app.post<{ Params: { kind: RemoteKind } }>(`${prefix}/remote/:kind/sync`, {
    schema: remoteKindSchema,
  }, async ({ params }, reply) => {
    try {
      const result = await syncRemote(params.kind, true)
      return {
        uploaded: true,
        fileName: result?.fileName ?? null,
        pruned: result?.pruned ?? 0,
        status: await status(),
      }
    } catch (error) {
      return reply.code(502).send({ message: (error as Error).message })
    }
  })

  async function saveRecovery(resources: unknown) {
    const content = snapshot(resources)
    if (Buffer.byteLength(content) > maxBackupBytes) throw new Error('当前账本超过 30 MB，无法创建恢复前备份。')
    const stamp = new Date().toISOString().replace(/\D/g, '')
    await atomicFile(join(directory, `before-restore-${stamp}-${randomUUID()}.json`), content)
    const existing = await files(recoveryPattern)
    for (const expired of existing.slice(maxBackupVersions)) await rm(join(directory, expired), { force: true })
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

  return { saveRecovery, clearLocalBackups, serialize, notifyDataChanged }
}
