import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { FastifyInstance } from 'fastify'

const defaultProjectRoot = fileURLToPath(new URL('../../', import.meta.url))
const DEFAULT_REPO = 'TangerineSpecter/HuTaoWallet'
const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000 // 每 6 小时自动检测一次
const SEMVER_RE = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/
const TAG_RE = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/

export interface ReleaseInfo {
  version: string
  tag: string
  url: string | null
  notes: string
  publishedAt: string | null
  source: 'github-release' | 'github-tags' | 'git-remote'
}

export type UpdateJobStatus = 'idle' | 'running' | 'manual_restart_required' | 'succeeded' | 'failed'

export interface UpdateJobState {
  status: UpdateJobStatus
  targetTag: string | null
  startedAt: string | null
  finishedAt: string | null
  message: string | null
  runnerPid?: number | null
}

export interface SystemUpdateResponse {
  currentVersion: string
  latestVersion: string | null
  latestTag: string | null
  hasUpdate: boolean
  releaseUrl: string | null
  releaseNotes: string
  publishedAt: string | null
  checkedAt: string | null
  checkError: string | null
  canSelfUpdate: boolean
  disabledReason: string | null
  serviceManager: string | null
  job: {
    status: UpdateJobStatus
    targetTag: string | null
    startedAt: string | null
    finishedAt: string | null
    message: string | null
    logTail: string
  }
}

export interface SystemUpdateOptions {
  projectRoot?: string
  repo?: string
  autoSchedule?: boolean
  effectiveUid?: number
  fetchLatest?: (repo: string, projectRoot: string) => Promise<ReleaseInfo | null>
  triggerDeploy?: (params: { projectRoot: string; targetTag: string; stateFile: string; logFile: string; serviceManager: string }) => number
}

interface ParsedSemver {
  major: number
  minor: number
  patch: number
  prerelease: string[]
}

export function parseSemver(raw: string): ParsedSemver | null {
  const match = SEMVER_RE.exec(raw.trim())
  if (!match) return null
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] ? match[4].split('.') : [],
  }
}

export function compareSemver(a: string, b: string): number {
  const pa = parseSemver(a)
  const pb = parseSemver(b)
  if (!pa || !pb) return a.localeCompare(b)

  if (pa.major !== pb.major) return pa.major - pb.major
  if (pa.minor !== pb.minor) return pa.minor - pb.minor
  if (pa.patch !== pb.patch) return pa.patch - pb.patch

  if (pa.prerelease.length === 0 && pb.prerelease.length === 0) return 0
  if (pa.prerelease.length === 0) return 1
  if (pb.prerelease.length === 0) return -1

  const len = Math.max(pa.prerelease.length, pb.prerelease.length)
  for (let i = 0; i < len; i += 1) {
    const idA = pa.prerelease[i]
    const idB = pb.prerelease[i]
    if (idA === undefined) return -1
    if (idB === undefined) return 1
    const numA = /^\d+$/.test(idA)
    const numB = /^\d+$/.test(idB)
    if (numA && numB) {
      const diff = Number(idA) - Number(idB)
      if (diff !== 0) return diff
    } else if (numA !== numB) {
      return numA ? -1 : 1
    } else if (idA !== idB) {
      return idA.localeCompare(idB)
    }
  }
  return 0
}

function readCurrentVersion(projectRoot: string): string {
  try {
    const builtVersion = join(projectRoot, 'server', 'dist', 'version.json')
    const versionFile = import.meta.url.endsWith('/dist/systemUpdate.js') && existsSync(builtVersion)
      ? builtVersion
      : join(projectRoot, 'package.json')
    const pkg = JSON.parse(readFileSync(versionFile, 'utf8')) as { version?: string }
    return typeof pkg.version === 'string' && pkg.version.trim() ? pkg.version.trim() : '0.0.0'
  } catch {
    return '0.0.0'
  }
}

function readDeployServiceManager(projectRoot: string): string {
  const envFile = join(projectRoot, '.env.deploy')
  if (existsSync(envFile)) {
    try {
      const content = readFileSync(envFile, 'utf8')
      const match = /^HUTAO_SERVICE_MANAGER\s*=\s*["']?([^\s"'#]+)["']?/m.exec(content)
      if (match?.[1]) return match[1].trim()
    } catch {
      // ignore
    }
  }
  return (process.env.HUTAO_SERVICE_MANAGER || 'nohup').trim()
}

function isPidAlive(pid: number | null | undefined): boolean {
  if (!pid || !Number.isInteger(pid) || pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

function readLogTail(logFile: string, maxLines = 45): string {
  if (!existsSync(logFile)) return ''
  try {
    const content = readFileSync(logFile, 'utf8')
    const lines = content.replace(/\r/g, '').split('\n')
    return lines.slice(-maxLines).join('\n').trim()
  } catch {
    return ''
  }
}

function pickHighestStableTag(tags: string[]): string | null {
  const valid = tags
    .map(tag => tag.trim())
    .filter(tag => TAG_RE.test(tag))
    .filter(tag => {
      const parsed = parseSemver(tag)
      return parsed !== null && parsed.prerelease.length === 0
    })

  if (valid.length === 0) return null
  valid.sort((a, b) => compareSemver(b, a))
  return valid[0]
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 10_000): Promise<{ status: number; data: unknown }> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'HuTaoWallet-UpdateChecker',
      },
    })
    const text = await res.text()
    let data: unknown = null
    try {
      data = text ? JSON.parse(text) : null
    } catch {
      data = null
    }
    return { status: res.status, data }
  } finally {
    clearTimeout(timer)
  }
}

async function fetchLatestFromGitHubOrGit(repo: string, projectRoot: string): Promise<ReleaseInfo | null> {
  // 1) 优先读取 GitHub Releases 最新正式版本（附带发布说明）
  try {
    const releaseRes = await fetchJsonWithTimeout(`https://api.github.com/repos/${repo}/releases/latest`)
    if (releaseRes.status === 200 && releaseRes.data && typeof releaseRes.data === 'object') {
      const payload = releaseRes.data as {
        tag_name?: string
        html_url?: string
        body?: string
        published_at?: string
      }
      if (typeof payload.tag_name === 'string' && TAG_RE.test(payload.tag_name.trim())) {
        const tag = payload.tag_name.trim()
        return {
          tag,
          version: tag.replace(/^v/, ''),
          url: typeof payload.html_url === 'string' ? payload.html_url : `https://github.com/${repo}/releases/tag/${tag}`,
          notes: typeof payload.body === 'string' ? payload.body.trim().slice(0, 2000) : '',
          publishedAt: typeof payload.published_at === 'string' ? payload.published_at : null,
          source: 'github-release',
        }
      }
    }
  } catch {
    // 尝试回退到 Tags API / git ls-remote
  }

  // 2) 回退读取 GitHub Tags API
  try {
    const tagsRes = await fetchJsonWithTimeout(`https://api.github.com/repos/${repo}/tags?per_page=30`)
    if (tagsRes.status === 200 && Array.isArray(tagsRes.data)) {
      const tagNames = tagsRes.data
        .map(item => (item && typeof item === 'object' && typeof (item as { name?: unknown }).name === 'string' ? (item as { name: string }).name : ''))
        .filter(Boolean)
      const bestTag = pickHighestStableTag(tagNames)
      if (bestTag) {
        return {
          tag: bestTag,
          version: bestTag.replace(/^v/, ''),
          url: `https://github.com/${repo}/releases/tag/${bestTag}`,
          notes: '',
          publishedAt: null,
          source: 'github-tags',
        }
      }
    }
  } catch {
    // 尝试回退到 git ls-remote
  }

  // 3) 若当前是 Git 仓库，回退通过 git ls-remote 查询远端 Tag（适配内网已配置 git 代理或 SSH 的场景）
  if (existsSync(join(projectRoot, '.git'))) {
    try {
      const output = execFileSync('git', ['ls-remote', '--tags', '--refs', 'origin'], {
        cwd: projectRoot,
        encoding: 'utf8',
        timeout: 12_000,
        stdio: ['ignore', 'pipe', 'pipe'],
      })
      const tagNames = output
        .split('\n')
        .map(line => line.split('refs/tags/')[1] || '')
        .filter(Boolean)
      const bestTag = pickHighestStableTag(tagNames)
      if (bestTag) {
        return {
          tag: bestTag,
          version: bestTag.replace(/^v/, ''),
          url: `https://github.com/${repo}/releases/tag/${bestTag}`,
          notes: '',
          publishedAt: null,
          source: 'git-remote',
        }
      }
    } catch {
      // ignore
    }
  }

  throw new Error('无法连接到 GitHub 或远端仓库获取最新版本，请检查主机网络连接后重试。')
}

function defaultTriggerDeploy(params: {
  projectRoot: string
  targetTag: string
  stateFile: string
  logFile: string
  serviceManager: string
}): number {
  const { projectRoot, targetTag, stateFile, logFile, serviceManager } = params
  const runnerScript = `
const { spawnSync } = require('node:child_process');
const { openSync, closeSync, renameSync, writeFileSync } = require('node:fs');

const [projectRoot, targetTag, stateFile, logFile, serviceManager] = process.argv.slice(1);
const startedAt = new Date().toISOString();

function writeState(patch) {
  const tempFile = stateFile + '.' + process.pid + '.tmp';
  writeFileSync(tempFile, JSON.stringify({
    targetTag,
    startedAt,
    runnerPid: process.pid,
    ...patch,
  }, null, 2) + '\\n', 'utf8');
  renameSync(tempFile, stateFile);
}

const logFd = openSync(logFile, 'a');
try {
  const res = spawnSync('bash', ['deploy.sh', targetTag], {
    cwd: projectRoot,
    stdio: ['ignore', logFd, logFd],
    env: process.env,
  });
  const finishedAt = new Date().toISOString();
  if (res.status === 0) {
    if (serviceManager === 'bt') {
      writeState({
        status: 'manual_restart_required',
        finishedAt,
        message: '版本 ' + targetTag + ' 已构建完成，请在宝塔面板「网站 → Node 项目」中点击重启以生效。',
      });
    } else {
      writeState({
        status: 'succeeded',
        finishedAt,
        message: '已成功更新至 ' + targetTag + '。',
      });
    }
  } else {
    writeState({
      status: 'failed',
      finishedAt,
      message: '更新脚本执行失败（退出码 ' + (res.status ?? 'unknown') + '），请展开日志查看详情。',
    });
  }
} catch (error) {
  writeState({
    status: 'failed',
    finishedAt: new Date().toISOString(),
    message: '启动更新脚本失败：' + (error && error.message ? error.message : String(error)),
  });
} finally {
  closeSync(logFd);
}
`

  const child = spawn(process.execPath, ['--input-type=commonjs', '-e', runnerScript, projectRoot, targetTag, stateFile, logFile, serviceManager], {
    cwd: projectRoot,
    detached: true,
    stdio: 'ignore',
    env: process.env,
  })
  child.unref()
  return child.pid ?? 0
}

export function registerSystemUpdateRoutes(app: FastifyInstance, options: SystemUpdateOptions = {}) {
  const projectRoot = resolve(options.projectRoot ?? defaultProjectRoot)
  const repo = (options.repo ?? process.env.HUTAO_UPDATE_REPO ?? DEFAULT_REPO).trim()
  const runtimeDir = join(projectRoot, '.hutao-runtime')
  const stateFile = join(runtimeDir, 'update-state.json')
  const logFile = join(runtimeDir, 'update.log')
  const fetchLatest = options.fetchLatest ?? fetchLatestFromGitHubOrGit
  const triggerDeploy = options.triggerDeploy ?? defaultTriggerDeploy
  const currentVersion = readCurrentVersion(projectRoot)
  const effectiveUid = options.effectiveUid ?? process.geteuid?.()

  let cachedRelease: ReleaseInfo | null = null
  let checkedAtMs = 0
  let checkError: string | null = null
  let inflightCheck: Promise<void> | null = null

  function checkEnvironmentCapability(): { canSelfUpdate: boolean; disabledReason: string | null; serviceManager: string } {
    const serviceManager = readDeployServiceManager(projectRoot)
    const flag = (process.env.HUTAO_SELF_UPDATE ?? '').trim().toLowerCase()
    if (['off', 'false', '0', 'disabled'].includes(flag)) {
      return { canSelfUpdate: false, disabledReason: '已通过环境变量 HUTAO_SELF_UPDATE 关闭系统内一键更新。', serviceManager }
    }
    if (!existsSync(join(projectRoot, 'deploy.sh'))) {
      return { canSelfUpdate: false, disabledReason: '未找到 deploy.sh 脚本，当前运行环境不支持一键更新。', serviceManager }
    }
    if (!existsSync(join(projectRoot, '.git'))) {
      return { canSelfUpdate: false, disabledReason: '当前目录不是 Git 仓库，请通过 install.sh 或 git clone 部署以启用一键更新。', serviceManager }
    }
    if (serviceManager === 'systemd' && effectiveUid !== 0) {
      return { canSelfUpdate: false, disabledReason: '当前服务以普通用户运行，网页更新无法交互确认 systemd 运维权限。请在服务器终端更新。', serviceManager }
    }
    return { canSelfUpdate: true, disabledReason: null, serviceManager }
  }

  function readJobState(): UpdateJobState {
    if (!existsSync(stateFile)) {
      return { status: 'idle', targetTag: null, startedAt: null, finishedAt: null, message: null, runnerPid: null }
    }
    try {
      const parsed = JSON.parse(readFileSync(stateFile, 'utf8')) as Partial<UpdateJobState>
      const state: UpdateJobState = {
        status: parsed.status ?? 'idle',
        targetTag: parsed.targetTag ?? null,
        startedAt: parsed.startedAt ?? null,
        finishedAt: parsed.finishedAt ?? null,
        message: parsed.message ?? null,
        runnerPid: parsed.runnerPid ?? null,
      }

      if (state.status === 'running' && !isPidAlive(state.runnerPid)) {
        state.status = 'failed'
        state.finishedAt = state.finishedAt ?? new Date().toISOString()
        state.message = '更新进程已意外中断，请展开日志排查或在终端执行 ./deploy.sh。'
        writeJobState(state)
      }
      const targetVersion = state.targetTag?.replace(/^v/, '')
      if (state.status === 'manual_restart_required' && currentVersion === targetVersion) {
        state.status = 'succeeded'
        state.message = `已启动版本 ${state.targetTag}。`
      } else if (state.status === 'succeeded' && currentVersion !== targetVersion) {
        state.status = 'failed'
        state.message = `部署脚本已完成，当前服务仍运行 v${currentVersion}。请检查服务重启日志。`
      }
      return state
    } catch {
      return { status: 'idle', targetTag: null, startedAt: null, finishedAt: null, message: null, runnerPid: null }
    }
  }

  function writeJobState(state: UpdateJobState) {
    mkdirSync(runtimeDir, { recursive: true })
    const tempFile = `${stateFile}.${process.pid}.tmp`
    writeFileSync(tempFile, `${JSON.stringify(state, null, 2)}\n`, 'utf8')
    renameSync(tempFile, stateFile)
  }

  async function refreshRemote(force = false): Promise<void> {
    if (!force && checkedAtMs > 0 && Date.now() - checkedAtMs < CHECK_INTERVAL_MS) {
      return
    }
    if (inflightCheck) {
      await inflightCheck
      return
    }
    inflightCheck = (async () => {
      try {
        cachedRelease = await fetchLatest(repo, projectRoot)
        checkError = null
      } catch (error) {
        checkError = error instanceof Error ? error.message : String(error)
      } finally {
        checkedAtMs = Date.now()
        inflightCheck = null
      }
    })()
    await inflightCheck
  }

  function buildResponse(): SystemUpdateResponse {
    const latestVersion = cachedRelease?.version ?? null
    const hasUpdate = Boolean(latestVersion && compareSemver(latestVersion, currentVersion) > 0)
    const { canSelfUpdate, disabledReason, serviceManager } = checkEnvironmentCapability()
    const job = readJobState()

    return {
      currentVersion,
      latestVersion,
      latestTag: cachedRelease?.tag ?? null,
      hasUpdate,
      releaseUrl: cachedRelease?.url ?? null,
      releaseNotes: cachedRelease?.notes ?? '',
      publishedAt: cachedRelease?.publishedAt ?? null,
      checkedAt: checkedAtMs > 0 ? new Date(checkedAtMs).toISOString() : null,
      checkError,
      canSelfUpdate,
      disabledReason,
      serviceManager,
      job: {
        status: job.status,
        targetTag: job.targetTag,
        startedAt: job.startedAt,
        finishedAt: job.finishedAt,
        message: job.message,
        logTail: readLogTail(logFile),
      },
    }
  }

  app.get('/api/v1/system/update', async () => {
    if (checkedAtMs === 0) {
      await refreshRemote(false)
    }
    return buildResponse()
  })

  app.post('/api/v1/system/update/check', async () => {
    await refreshRemote(true)
    return buildResponse()
  })

  app.post<{ Body?: { targetTag?: string } }>('/api/v1/system/update/apply', async (request, reply) => {
    const { canSelfUpdate, disabledReason, serviceManager } = checkEnvironmentCapability()
    if (!canSelfUpdate) {
      return reply.code(400).send({ error: 'Update Unavailable', message: disabledReason || '当前环境不支持一键更新' })
    }

    const currentJob = readJobState()
    if (currentJob.status === 'running') {
      return reply.code(409).send({ error: 'Update In Progress', message: '已有更新任务正在执行，请稍候。' })
    }

    const requestedTag = typeof request.body?.targetTag === 'string' && request.body.targetTag.trim()
      ? request.body.targetTag.trim()
      : cachedRelease?.tag ?? ''

    if (!requestedTag || !TAG_RE.test(requestedTag)) {
      return reply.code(422).send({ error: 'Invalid Tag', message: '目标版本标签无效，请先点击「检查更新」。' })
    }

    // 校验工作区是否存在未提交的跟踪文件修改
    try {
      const dirty = execFileSync('git', ['status', '--porcelain', '--untracked-files=no'], {
        cwd: projectRoot,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      }).trim()
      if (dirty) {
        return reply.code(409).send({
          error: 'Dirty Working Tree',
          message: '检测到部署目录存在未提交的本地代码改动，为防止覆盖已中止自动更新，请先在终端处理。',
        })
      }
    } catch {
      // 忽略测试环境无 git 索引的场景
    }

    mkdirSync(runtimeDir, { recursive: true })
    const startedAt = new Date().toISOString()
    writeFileSync(logFile, `[${startedAt}] 开始执行一键更新至 ${requestedTag}（托管模式：${serviceManager}）...\n`, 'utf8')
    const initialState: UpdateJobState = {
      status: 'running',
      targetTag: requestedTag,
      startedAt,
      finishedAt: null,
      message: `正在拉取 ${requestedTag}、构建并重启服务...`,
      runnerPid: null,
    }
    writeJobState(initialState)

    const runnerPid = triggerDeploy({
      projectRoot,
      targetTag: requestedTag,
      stateFile,
      logFile,
      serviceManager,
    })
    writeJobState({ ...initialState, runnerPid })

    return reply.code(202).send(buildResponse())
  })

  if (options.autoSchedule !== false) {
    const initialTimer = setTimeout(() => {
      void refreshRemote(false)
    }, 15_000)
    initialTimer.unref()

    const intervalTimer = setInterval(() => {
      void refreshRemote(true)
    }, CHECK_INTERVAL_MS)
    intervalTimer.unref()

    app.addHook('onClose', async () => {
      clearTimeout(initialTimer)
      clearInterval(intervalTimer)
    })
  }
}
