import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'

const exec = promisify(execFile)

export const maxBackupBytes = 30 * 1024 * 1024
export const maxBackupVersions = 10
export const remoteKinds = ['webdav', 'sftp'] as const
export type RemoteKind = typeof remoteKinds[number]
export const autoSyncModes = ['off', 'change', 'hourly', 'daily'] as const
export type AutoSyncMode = typeof autoSyncModes[number]

export const snapshotPattern = /^hutao-(\d{8})-(\d{6})\.json$/
export const legacyFileName = 'hutaowallet.json'

export interface StoredWebDavConfig {
  url: string
  username: string
  password: string
}

export interface PublicWebDavConfig {
  url: string
  username: string
  hasPassword: boolean
}

export interface StoredSftpConfig {
  host: string
  port: number
  user: string
  directory: string
  identity: string
  knownHosts: string
}

export interface RemoteBackupItem {
  name: string
  createdAt: string | null
  size?: number
  legacy: boolean
}

export interface UploadRemoteResult {
  fileName: string
  pruned: number
}

interface ResolvedWebDavConfig {
  dirUrl: URL
  headers: Headers
}

interface ResolvedSftpConfig {
  directory: string
  options: string[]
  destination: string
}

export function isRemoteBackupName(name: string): boolean {
  return snapshotPattern.test(name) || name === legacyFileName
}

export function formatSnapshotName(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  const pick = (type: string) => parts.find(part => part.type === type)?.value ?? '00'
  return `hutao-${pick('year')}${pick('month')}${pick('day')}-${pick('hour')}${pick('minute')}${pick('second')}.json`
}

export function parseSnapshotTimestamp(name: string): string | null {
  const match = snapshotPattern.exec(name)
  if (!match) return null
  const [, day, clock] = match
  const iso = `${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6, 8)}T${clock.slice(0, 2)}:${clock.slice(2, 4)}:${clock.slice(4, 6)}+08:00`
  const parsed = new Date(iso)
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString()
}

export function sortRemoteBackups(items: RemoteBackupItem[]): RemoteBackupItem[] {
  return [...items].sort((left, right) => {
    if (left.legacy !== right.legacy) return left.legacy ? 1 : -1
    return right.name.localeCompare(left.name)
  })
}

export function normalizeWebDavInput(raw: StoredWebDavConfig): StoredWebDavConfig {
  const url = raw.url.trim()
  const username = raw.username.trim()
  const password = raw.password
  if (!url) throw new Error('请填写 WebDAV 目录地址。')
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    throw new Error('WebDAV 地址格式无效，请输入完整的 http:// 或 https:// 地址。')
  }
  if (parsed.username || parsed.password || parsed.search || parsed.hash ||
      (parsed.protocol !== 'https:' && parsed.protocol !== 'http:')) {
    throw new Error('WebDAV 地址须使用 http:// 或 https://，且不能包含凭据、查询参数或片段。')
  }
  if (Boolean(username) !== Boolean(password)) {
    throw new Error('请同时填写 WebDAV 用户名和密码，或均留空。')
  }
  if (username.includes(':')) {
    throw new Error('WebDAV 用户名不能包含冒号。')
  }
  return { url, username, password }
}

export function normalizeSftpInput(raw: StoredSftpConfig): StoredSftpConfig {
  const host = raw.host.trim()
  const user = raw.user.trim()
  const directory = raw.directory.trim().replace(/\/+$/, '') || '/'
  const port = Number(raw.port || 22)
  const identity = raw.identity.trim()
  const knownHosts = raw.knownHosts.trim()

  if (!/^[A-Za-z0-9][A-Za-z0-9.-]*$/.test(host) ||
      !/^[A-Za-z0-9_][A-Za-z0-9_.-]*$/.test(user) ||
      !/^\/[A-Za-z0-9_./-]*$/.test(directory) ||
      directory.split('/').includes('..') ||
      !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('请检查 SFTP 主机名、用户名、端口和远端绝对目录。')
  }
  if ((identity && !identity.startsWith('/')) || (knownHosts && !knownHosts.startsWith('/'))) {
    throw new Error('SFTP 私钥和 known_hosts 必须使用绝对路径。')
  }
  return { host, port, user, directory, identity, knownHosts }
}

function envWebDavConfig(): StoredWebDavConfig | null {
  const url = process.env.HUTAO_WEBDAV_URL?.trim()
  if (!url) return null
  return {
    url,
    username: process.env.HUTAO_WEBDAV_USER?.trim() ?? '',
    password: process.env.HUTAO_WEBDAV_PASSWORD ?? '',
  }
}

function envSftpConfig(): StoredSftpConfig | null {
  const host = process.env.HUTAO_SFTP_HOST?.trim()
  if (!host) return null
  return {
    host,
    port: Number(process.env.HUTAO_SFTP_PORT || 22),
    user: process.env.HUTAO_SFTP_USER?.trim() ?? '',
    directory: process.env.HUTAO_SFTP_DIR?.trim() ?? '',
    identity: process.env.HUTAO_SFTP_IDENTITY?.trim() ?? '',
    knownHosts: process.env.HUTAO_SFTP_KNOWN_HOSTS?.trim() ?? '',
  }
}

function compileWebDav(stored: StoredWebDavConfig): ResolvedWebDavConfig {
  const normalized = normalizeWebDavInput(stored)
  const dirUrl = new URL(normalized.url)
  dirUrl.pathname = dirUrl.pathname.replace(/\/?$/, '/')
  const headers = new Headers(
    normalized.username
      ? { Authorization: 'Basic ' + Buffer.from(`${normalized.username}:${normalized.password}`).toString('base64') }
      : {},
  )
  return { dirUrl, headers }
}

function compileSftp(stored: StoredSftpConfig): ResolvedSftpConfig {
  const normalized = normalizeSftpInput(stored)
  const options = [
    '-F', '/dev/null',
    '-b', '-',
    '-P', String(normalized.port),
    '-oBatchMode=yes',
    '-oConnectTimeout=8',
    '-oServerAliveInterval=5',
    '-oServerAliveCountMax=2',
  ]
  if (normalized.knownHosts) {
    options.push(
      '-oStrictHostKeyChecking=yes',
      `-oUserKnownHostsFile="${normalized.knownHosts.replace(/["\\]/g, '\\$&')}"`,
      '-oGlobalKnownHostsFile=/dev/null',
    )
  } else {
    options.push('-oStrictHostKeyChecking=accept-new')
  }
  if (normalized.identity) {
    options.push('-oIdentitiesOnly=yes', '-i', normalized.identity)
  }
  return {
    directory: normalized.directory,
    options,
    destination: `${normalized.user}@${normalized.host}`,
  }
}

export function resolveWebDav(stored: StoredWebDavConfig | null): {
  source: 'ui' | 'env' | 'none'
  raw: StoredWebDavConfig | null
  publicConfig: PublicWebDavConfig | null
} {
  if (stored) {
    return {
      source: 'ui',
      raw: stored,
      publicConfig: { url: stored.url, username: stored.username, hasPassword: Boolean(stored.password) },
    }
  }
  const env = envWebDavConfig()
  if (env) {
    return {
      source: 'env',
      raw: env,
      publicConfig: { url: env.url, username: env.username, hasPassword: Boolean(env.password) },
    }
  }
  return { source: 'none', raw: null, publicConfig: null }
}

export function resolveSftp(stored: StoredSftpConfig | null): {
  source: 'ui' | 'env' | 'none'
  raw: StoredSftpConfig | null
  publicConfig: StoredSftpConfig | null
} {
  if (stored) {
    return { source: 'ui', raw: stored, publicConfig: { ...stored } }
  }
  const env = envSftpConfig()
  if (env) {
    return { source: 'env', raw: env, publicConfig: { ...env } }
  }
  return { source: 'none', raw: null, publicConfig: null }
}

function davFileUrl(config: ResolvedWebDavConfig, fileName: string): URL {
  const url = new URL(config.dirUrl)
  url.pathname = url.pathname + encodeURIComponent(fileName)
  return url
}

async function davRequest(
  url: URL,
  baseHeaders: Headers,
  method: string,
  extra?: Record<string, string>,
  body?: string,
) {
  const headers = new Headers(baseHeaders)
  for (const [name, value] of Object.entries(extra ?? {})) headers.set(name, value)
  try {
    return await fetch(url, { method, headers, body, redirect: 'error', signal: AbortSignal.timeout(25_000) })
  } catch {
    throw new Error('无法连接 WebDAV，请检查地址、网络和证书。')
  }
}

async function limitedText(response: Response, limit = maxBackupBytes) {
  if (!response.body) return ''
  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let bytes = 0
  let content = ''
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) return content + decoder.decode()
      bytes += value.byteLength
      if (bytes > limit) throw new Error('远端备份超过 30 MB。')
      content += decoder.decode(value, { stream: true })
    }
  } finally {
    await reader.cancel().catch(() => undefined)
  }
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
}

function extractTagText(xml: string, tagName: string): string | null {
  const regex = new RegExp(`<(?:[A-Za-z0-9_-]+:)?${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:[A-Za-z0-9_-]+:)?${tagName}>`, 'i')
  const match = regex.exec(xml)
  return match ? decodeXmlEntities(match[1].trim()) : null
}

function parsePropfindBackups(xml: string): RemoteBackupItem[] {
  const blocks = xml.match(/<(?:[A-Za-z0-9_-]+:)?response(?:\s[^>]*)?>[\s\S]*?<\/(?:[A-Za-z0-9_-]+:)?response>/gi) ?? []
  const byName = new Map<string, RemoteBackupItem>()
  for (const block of blocks) {
    const href = extractTagText(block, 'href')
    if (!href) continue
    let pathname = href
    try {
      if (/^https?:\/\//i.test(href)) pathname = new URL(href).pathname
    } catch {
      // keep raw href path
    }
    const segments = pathname.split('/').filter(Boolean)
    const rawName = segments.at(-1)
    if (!rawName) continue
    let name: string
    try {
      name = decodeURIComponent(rawName)
    } catch {
      name = rawName
    }
    if (!isRemoteBackupName(name)) continue
    const sizeText = extractTagText(block, 'getcontentlength')
    const parsedSize = sizeText ? Number(sizeText) : Number.NaN
    const lastModified = extractTagText(block, 'getlastmodified')
    let createdAt = parseSnapshotTimestamp(name)
    if (!createdAt && lastModified) {
      const parsedDate = new Date(lastModified)
      if (!Number.isNaN(parsedDate.getTime())) createdAt = parsedDate.toISOString()
    }
    byName.set(name, {
      name,
      createdAt,
      ...(Number.isFinite(parsedSize) && parsedSize >= 0 ? { size: parsedSize } : {}),
      legacy: name === legacyFileName,
    })
  }
  return sortRemoteBackups(Array.from(byName.values()))
}

async function listDav(config: ResolvedWebDavConfig): Promise<RemoteBackupItem[]> {
  const propfindBody = '<?xml version="1.0" encoding="utf-8"?><d:propfind xmlns:d="DAV:"><d:prop><d:getcontentlength/><d:getlastmodified/></d:prop></d:propfind>'
  const response = await davRequest(config.dirUrl, config.headers, 'PROPFIND', {
    Depth: '1',
    'Content-Type': 'application/xml; charset=utf-8',
  }, propfindBody)
  if (response.status === 207 || response.ok) {
    const xml = await limitedText(response, 4 * 1024 * 1024)
    return parsePropfindBackups(xml)
  }
  await response.body?.cancel()
  if (response.status === 401 || response.status === 403) {
    throw new Error(`WebDAV 认证失败或无目录权限（HTTP ${response.status}）。`)
  }
  if (response.status === 404) {
    throw new Error('WebDAV 远端目录不存在，请先在服务端创建该目录。')
  }
  throw new Error(`读取 WebDAV 目录失败（HTTP ${response.status}）。`)
}

async function getDavFile(config: ResolvedWebDavConfig, fileName: string): Promise<string> {
  const response = await davRequest(davFileUrl(config, fileName), config.headers, 'GET', {
    'Cache-Control': 'no-cache',
  })
  if (response.ok) return limitedText(response)
  await response.body?.cancel()
  if (response.status === 404) throw new Error('远端备份文件不存在。')
  throw new Error(`下载 WebDAV 备份失败（HTTP ${response.status}）。`)
}

async function putDavSnapshot(
  config: ResolvedWebDavConfig,
  content: string,
  fileName: string,
  retain = maxBackupVersions,
): Promise<UploadRemoteResult> {
  const response = await davRequest(davFileUrl(config, fileName), config.headers, 'PUT', {
    'Content-Type': 'application/json; charset=utf-8',
  }, content)
  await response.body?.cancel()
  if (response.status === 401 || response.status === 403) {
    throw new Error(`WebDAV 写入权限不足或认证失败（HTTP ${response.status}）。`)
  }
  if (!response.ok) {
    throw new Error(`上传 WebDAV 备份失败（HTTP ${response.status}）。`)
  }

  let pruned = 0
  try {
    const listed = await listDav(config)
    const snapshots = listed.filter(item => !item.legacy).map(item => item.name)
    const retained = Array.from(new Set([fileName, ...snapshots])).sort().reverse()
    for (const expired of retained.slice(retain)) {
      const del = await davRequest(davFileUrl(config, expired), config.headers, 'DELETE')
      await del.body?.cancel()
      if (del.ok || del.status === 404) pruned++
    }
  } catch {
    // 清理旧版本失败不影响本次已成功上传的快照
  }
  return { fileName, pruned }
}

async function sftpBatch(config: ResolvedSftpConfig, commands: string[]) {
  const child = exec('/usr/bin/sftp', [...config.options, config.destination], {
    timeout: 30_000,
    maxBuffer: 2 * 1024 * 1024,
    env: { ...process.env, LC_ALL: 'C' },
  })
  child.child?.stdin?.on('error', () => undefined)
  child.child?.stdin?.end([`cd "${config.directory}"`, ...commands, ''].join('\n'))
  return child
}

async function withSftp<T>(
  stored: StoredSftpConfig | null,
  run: (config: ResolvedSftpConfig, temp: string) => Promise<T>,
) {
  if (!stored) throw new Error('尚未配置 SFTP 连接信息。')
  const config = compileSftp(stored)
  const temp = await mkdtemp(join(tmpdir(), 'hutao-sync-'))
  try {
    return await run(config, temp)
  } catch (error) {
    if (error instanceof Error && !('cmd' in error) && !('code' in error)) throw error
    throw new Error('SFTP 操作失败，请检查主机密钥、SSH 密钥登录与远端目录权限。')
  } finally {
    await rm(temp, { recursive: true, force: true })
  }
}

async function listSftp(config: ResolvedSftpConfig): Promise<RemoteBackupItem[]> {
  const { stdout } = await sftpBatch(config, ['ls -1'])
  const items: RemoteBackupItem[] = []
  const seen = new Set<string>()
  for (const rawLine of stdout.split(/\r?\n/)) {
    const name = rawLine.trim()
    if (!name || seen.has(name) || !isRemoteBackupName(name)) continue
    seen.add(name)
    items.push({
      name,
      createdAt: parseSnapshotTimestamp(name),
      legacy: name === legacyFileName,
    })
  }
  return sortRemoteBackups(items)
}

async function getSftpFile(config: ResolvedSftpConfig, temp: string, fileName: string): Promise<string> {
  const local = join(temp, 'download.json')
  await sftpBatch(config, [`get ${fileName} ${JSON.stringify(local)}`])
  if ((await stat(local)).size > maxBackupBytes) throw new Error('远端备份超过 30 MB。')
  return readFile(local, 'utf8')
}

async function putSftpSnapshot(
  config: ResolvedSftpConfig,
  temp: string,
  content: string,
  fileName: string,
  retain = maxBackupVersions,
): Promise<UploadRemoteResult> {
  const local = join(temp, 'upload.json')
  const remoteTemp = `.hutao-${randomUUID()}.tmp`
  await writeFile(local, content, { mode: 0o600 })
  try {
    await sftpBatch(config, [`put ${JSON.stringify(local)} ${remoteTemp}`, `rename ${remoteTemp} ${fileName}`])
  } catch (error) {
    await sftpBatch(config, [`-rm ${remoteTemp}`]).catch(() => undefined)
    throw error
  }

  let pruned = 0
  try {
    const listed = await listSftp(config)
    const snapshots = listed.filter(item => !item.legacy).map(item => item.name)
    const retained = Array.from(new Set([fileName, ...snapshots])).sort().reverse()
    const expired = retained.slice(retain)
    if (expired.length) {
      await sftpBatch(config, expired.map(name => `-rm ${name}`))
      pruned = expired.length
    }
  } catch {
    // 清理旧版本失败不影响本次已成功上传的快照
  }
  return { fileName, pruned }
}

export async function testRemoteConnection(
  kind: RemoteKind,
  config: StoredWebDavConfig | StoredSftpConfig | null,
): Promise<{ count: number }> {
  const backups = await listRemoteBackups(kind, config)
  return { count: backups.length }
}

export async function listRemoteBackups(
  kind: RemoteKind,
  config: StoredWebDavConfig | StoredSftpConfig | null,
): Promise<RemoteBackupItem[]> {
  if (kind === 'webdav') {
    if (!config) throw new Error('尚未配置 WebDAV 连接信息。')
    return listDav(compileWebDav(config as StoredWebDavConfig))
  }
  return withSftp(config as StoredSftpConfig | null, (resolved) => listSftp(resolved))
}

export async function readRemoteBackup(
  kind: RemoteKind,
  config: StoredWebDavConfig | StoredSftpConfig | null,
  fileName: string,
): Promise<string> {
  if (!isRemoteBackupName(fileName)) throw new Error('无效的备份文件名。')
  if (kind === 'webdav') {
    if (!config) throw new Error('尚未配置 WebDAV 连接信息。')
    return getDavFile(compileWebDav(config as StoredWebDavConfig), fileName)
  }
  return withSftp(config as StoredSftpConfig | null, (resolved, temp) => getSftpFile(resolved, temp, fileName))
}

export async function uploadRemoteBackup(
  kind: RemoteKind,
  config: StoredWebDavConfig | StoredSftpConfig | null,
  content: string,
  options?: { fileName?: string; retain?: number },
): Promise<UploadRemoteResult> {
  if (Buffer.byteLength(content) > maxBackupBytes) {
    throw new Error('账本备份超过 30 MB。')
  }
  const fileName = options?.fileName ?? formatSnapshotName()
  if (!snapshotPattern.test(fileName)) {
    throw new Error('无效的远端快照文件名。')
  }
  const retain = options?.retain ?? maxBackupVersions
  if (kind === 'webdav') {
    if (!config) throw new Error('尚未配置 WebDAV 连接信息。')
    return putDavSnapshot(compileWebDav(config as StoredWebDavConfig), content, fileName, retain)
  }
  return withSftp(config as StoredSftpConfig | null, (resolved, temp) =>
    putSftpSnapshot(resolved, temp, content, fileName, retain),
  )
}
