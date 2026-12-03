import { execFile } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'

const exec = promisify(execFile)
export const maxBackupBytes = 30 * 1024 * 1024
export const remoteKinds = ['webdav', 'sftp'] as const
export type RemoteKind = typeof remoteKinds[number]
const fileName = 'hutaowallet.json'
const lockName = '.hutaowallet-sync-lock'
type RemoteFile = { content: string; etag?: string }
export const fingerprint = (file: RemoteFile | null) =>
  file ? createHash('sha256').update(file.content).digest('hex') : null

export class RemoteConflict extends Error {
  constructor() { super('远端备份已变化，请重新检查后再上传。') }
}

function webDavConfig() {
  const address = process.env.HUTAO_WEBDAV_URL
  if (!address) return
  const url = new URL(address)
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if (url.username || url.password || url.search || url.hash ||
      (url.protocol !== 'https:' && !(loopback && url.protocol === 'http:'))) {
    throw new Error('WebDAV 地址须使用 HTTPS，且不能包含凭据、查询参数或片段。')
  }
  url.pathname = url.pathname.replace(/\/?$/, '/') + fileName
  const username = process.env.HUTAO_WEBDAV_USER
  const password = process.env.HUTAO_WEBDAV_PASSWORD
  if (Boolean(username) !== Boolean(password)) throw new Error('请同时填写 WebDAV 用户名和密码。')
  if (username?.includes(':')) throw new Error('WebDAV 用户名不能包含冒号。')
  const headers = new Headers(username ? { Authorization: 'Basic ' + Buffer.from(`${username}:${password}`).toString('base64') } : {})
  return { url, headers }
}

function sftpConfig() {
  const host = process.env.HUTAO_SFTP_HOST
  if (!host) return
  const user = process.env.HUTAO_SFTP_USER || ''
  const directory = process.env.HUTAO_SFTP_DIR || ''
  const port = Number(process.env.HUTAO_SFTP_PORT || 22)
  if (!/^[A-Za-z0-9][A-Za-z0-9.-]*$/.test(host) || !/^[A-Za-z0-9_][A-Za-z0-9_.-]*$/.test(user) ||
      !/^\/[A-Za-z0-9_./-]*$/.test(directory) || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('请检查 SFTP 主机名、用户名、端口和远端绝对目录。')
  }
  const identity = process.env.HUTAO_SFTP_IDENTITY
  const knownHosts = process.env.HUTAO_SFTP_KNOWN_HOSTS
  if ((identity && !identity.startsWith('/')) || (knownHosts && !knownHosts.startsWith('/'))) {
    throw new Error('SFTP 私钥和 known_hosts 必须使用绝对路径。')
  }
  const options = ['-F', '/dev/null', '-b', '-', '-P', String(port), '-oBatchMode=yes', '-oStrictHostKeyChecking=yes',
    '-oConnectTimeout=8', '-oServerAliveInterval=5', '-oServerAliveCountMax=2']
  if (identity) options.push('-oIdentitiesOnly=yes', '-i', identity)
  if (knownHosts) options.push(`-oUserKnownHostsFile="${knownHosts.replace(/["\\]/g, '\\$&')}"`, '-oGlobalKnownHostsFile=/dev/null')
  return { directory, options, destination: `${user}@${host}` }
}

export function configuredRemotes() {
  return { webdav: Boolean(process.env.HUTAO_WEBDAV_URL), sftp: Boolean(process.env.HUTAO_SFTP_HOST) }
}

async function davRequest(config: NonNullable<ReturnType<typeof webDavConfig>>, method: string, extra?: Record<string, string>, body?: string) {
  const headers = new Headers(config.headers)
  for (const [name, value] of Object.entries(extra ?? {})) headers.set(name, value)
  try {
    return await fetch(config.url, { method, headers, body, redirect: 'error', signal: AbortSignal.timeout(25_000) })
  } catch {
    throw new Error('无法连接 WebDAV，请检查地址、网络和证书。')
  }
}

async function limitedText(response: Response) {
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
      if (bytes > maxBackupBytes) throw new Error('远端备份超过 30 MB。')
      content += decoder.decode(value, { stream: true })
    }
  } finally {
    await reader.cancel().catch(() => undefined)
  }
}

async function getDav(config: NonNullable<ReturnType<typeof webDavConfig>>): Promise<RemoteFile | null> {
  const response = await davRequest(config, 'GET', { 'Cache-Control': 'no-cache' })
  if (response.ok) return { content: await limitedText(response), etag: response.headers.get('etag') ?? undefined }
  await response.body?.cancel()
  if (response.status === 404) return null
  throw new Error(`读取 WebDAV 备份失败（HTTP ${response.status}）。`)
}

async function sftpBatch(config: NonNullable<ReturnType<typeof sftpConfig>>, commands: string[]) {
  const child = exec('/usr/bin/sftp', [...config.options, config.destination], {
    timeout: 30_000, maxBuffer: 1024 * 1024, env: { ...process.env, LC_ALL: 'C' },
  })
  child.child?.stdin?.on('error', () => undefined)
  child.child?.stdin?.end([`cd "${config.directory}"`, ...commands, ''].join('\n'))
  return child
}

async function getSftp(config: NonNullable<ReturnType<typeof sftpConfig>>, temp: string): Promise<RemoteFile | null> {
  const { stdout } = await sftpBatch(config, ['ls -1'])
  if (!stdout.split(/\r?\n/).some(line => line.trim() === fileName)) return null
  const local = join(temp, 'download.json')
  await sftpBatch(config, [`get ${fileName} ${JSON.stringify(local)}`])
  if ((await stat(local)).size > maxBackupBytes) throw new Error('远端备份超过 30 MB。')
  return { content: await readFile(local, 'utf8') }
}

async function withSftp<T>(run: (config: NonNullable<ReturnType<typeof sftpConfig>>, temp: string) => Promise<T>) {
  const config = sftpConfig()
  if (!config) throw new Error('尚未在后端配置 SFTP。')
  const temp = await mkdtemp(join(tmpdir(), 'hutao-sync-'))
  try {
    return await run(config, temp)
  } catch (error) {
    if (error instanceof Error && !('cmd' in error) && !('code' in error)) throw error
    throw new Error('SFTP 操作失败，请检查主机密钥、SSH 登录和远端目录权限。')
  } finally {
    await rm(temp, { recursive: true, force: true })
  }
}

export async function readRemote(kind: RemoteKind) {
  if (kind === 'sftp') return withSftp(getSftp)
  const config = webDavConfig()
  if (!config) throw new Error('尚未在后端配置 WebDAV。')
  return getDav(config)
}

export async function writeRemote(kind: RemoteKind, content: string, expected: string | null) {
  if (Buffer.byteLength(content) > maxBackupBytes) throw new Error('账本备份超过 30 MB。')
  if (kind === 'webdav') {
    const config = webDavConfig()
    if (!config) throw new Error('尚未在后端配置 WebDAV。')
    const current = await getDav(config)
    if (fingerprint(current) !== expected) throw new RemoteConflict()
    if (current && !current.etag?.startsWith('"')) throw new Error('WebDAV 服务未提供强 ETag，无法安全覆盖远端备份。')
    const response = await davRequest(config, 'PUT', {
      'Content-Type': 'application/json',
      ...(current ? { 'If-Match': current.etag! } : { 'If-None-Match': '*' }),
    }, content)
    await response.body?.cancel()
    if (response.status === 412) throw new RemoteConflict()
    if (!response.ok) throw new Error(`上传 WebDAV 备份失败（HTTP ${response.status}）。`)
    return
  }
  await withSftp(async (config, temp) => {
    try {
      await sftpBatch(config, [`mkdir ${lockName}`])
    } catch {
      throw new Error('无法锁定远端目录。请确认目录可写，且没有其他设备正在上传。')
    }
    const remoteTemp = `.hutao-${randomUUID()}.tmp`
    try {
      const current = await getSftp(config, temp)
      if (fingerprint(current) !== expected) throw new RemoteConflict()
      const local = join(temp, 'upload.json')
      await writeFile(local, content, { mode: 0o600 })
      await sftpBatch(config, [`put ${JSON.stringify(local)} ${remoteTemp}`, `rename ${remoteTemp} ${fileName}`])
    } finally {
      await sftpBatch(config, [`-rm ${remoteTemp}`, `rmdir ${lockName}`]).catch(() => undefined)
    }
  })
}
