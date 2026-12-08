import { createReadStream, existsSync, realpathSync, statSync } from 'node:fs'
import { extname, isAbsolute, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'

const projectRoot = fileURLToPath(new URL('../../', import.meta.url))

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.eot': 'application/vnd.ms-fontobject',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
}

function resolveStaticDir(override?: string): string | null {
  const raw = (override ?? process.env.HUTAO_STATIC_DIR ?? '').trim()
  if (raw && ['off', 'false', '0', 'none'].includes(raw.toLowerCase())) {
    return null
  }
  const candidate = raw ? resolve(projectRoot, raw) : resolve(projectRoot, 'dist')
  const indexFile = resolve(candidate, 'index.html')
  if (!existsSync(indexFile)) {
    return null
  }
  return realpathSync(candidate)
}

function isInsideRoot(rootDir: string, targetPath: string): boolean {
  const rel = relative(rootDir, targetPath)
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel))
}

function safeResolveFile(rootDir: string, urlPath: string): string | null {
  let decoded: string
  try {
    decoded = decodeURIComponent(urlPath)
  } catch {
    return null
  }
  if (decoded.includes('\0')) return null

  const normalized = decoded.replace(/^\/+/, '')
  const candidate = resolve(rootDir, normalized || 'index.html')
  if (!isInsideRoot(rootDir, candidate)) return null
  if (!existsSync(candidate)) return null

  try {
    const realTarget = realpathSync(candidate)
    if (!isInsideRoot(rootDir, realTarget)) return null
    const stats = statSync(realTarget)
    if (stats.isFile()) return realTarget
    if (stats.isDirectory()) {
      const nestedIndex = resolve(realTarget, 'index.html')
      if (existsSync(nestedIndex)) {
        const realNested = realpathSync(nestedIndex)
        if (isInsideRoot(rootDir, realNested) && statSync(realNested).isFile()) {
          return realNested
        }
      }
    }
  } catch {
    return null
  }
  return null
}

function sendStaticFile(request: FastifyRequest, reply: FastifyReply, filePath: string, rootDir: string) {
  const ext = extname(filePath).toLowerCase()
  const mime = MIME_TYPES[ext] || 'application/octet-stream'
  const rel = relative(rootDir, filePath).replace(/\\/g, '/')
  const cacheControl = rel.startsWith('assets/')
    ? 'public, max-age=31536000, immutable'
    : 'no-cache'

  reply.header('Content-Type', mime)
  reply.header('Cache-Control', cacheControl)
  if (request.method === 'HEAD') {
    const stats = statSync(filePath)
    reply.header('Content-Length', String(stats.size))
    return reply.code(200).send()
  }
  return reply.code(200).send(createReadStream(filePath))
}

export function registerStaticWeb(app: FastifyInstance, staticDirOverride?: string): string | null {
  const rootDir = resolveStaticDir(staticDirOverride)
  if (!rootDir) {
    return null
  }

  const indexFile = realpathSync(resolve(rootDir, 'index.html'))

  app.setNotFoundHandler((request, reply) => {
    const pathname = (request.url.split('?')[0] || '/').trim()

    if (pathname === '/api' || pathname.startsWith('/api/')) {
      return reply.code(404).send({
        error: 'Not Found',
        message: `Route ${request.method}:${request.url} not found`,
      })
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return reply.code(404).send({
        error: 'Not Found',
        message: `Route ${request.method}:${request.url} not found`,
      })
    }

    const filePath = safeResolveFile(rootDir, pathname)
    if (filePath) {
      return sendStaticFile(request, reply, filePath, rootDir)
    }

    // 带扩展名的静态资源不存在时返回 404，避免把 HTML 当作 JS/CSS 返回
    if (extname(pathname)) {
      return reply.code(404).send({ error: 'Not Found', message: 'Static asset not found' })
    }

    return sendStaticFile(request, reply, indexFile, rootDir)
  })

  return rootDir
}
