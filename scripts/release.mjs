#!/usr/bin/env node
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

const FILES = {
  rootPkg: path.join(ROOT, 'package.json'),
  serverPkg: path.join(ROOT, 'server', 'package.json'),
  lockfile: path.join(ROOT, 'package-lock.json'),
  readme: path.join(ROOT, 'README.md'),
}

const SEMVER_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/
const README_BADGE_RE = /(https:\/\/img\.shields\.io\/badge\/Version-v)([^\s?]+?)(-E06C66\?style=flat)/
const README_SECTION_RE = /(## 当前系统版本(?:\r?\n)+```\r?\n)([^\r\n]+)(\r?\n```)/

function printHelp() {
  console.log(`HuTao Wallet 一键发版与版本同步工具

用法:
  npm run release                                    # 在终端中提示输入目标版本
  npm run release -- <version|patch|minor|major> [options]
  npm run release -- --check [--expect-tag vX.Y.Z]

参数:
  <version>           指定语义化版本号，支持带或不带 v 前缀（如 0.1.0 或 v0.1.0）
  patch|minor|major   基于 package.json 当前版本自动递增

选项:
  --check             仅校验系统配置文件与 README 版本号是否一致
  --expect-tag <tag>  配合 --check 校验版本是否与指定 Git tag 一致
  --sync-only         仅同步修改各文件中的版本号，不执行构建/测试/提交/打标签
  --no-push           本地提交并打 tag，但不推送到 origin
  --skip-checks       跳过 npm run build 与 npm test 校验
  --dry-run           仅预览目标版本与执行步骤，不修改文件
  -h, --help          显示此帮助信息
`)
}

function encodeBadgeVersion(version) {
  return version.replace(/_/g, '__').replace(/-/g, '--')
}

function decodeBadgeVersion(encoded) {
  return encoded.replace(/--/g, '-').replace(/__/g, '_')
}

function readJson(filePath) {
  return JSON.parse(readFileSync(filePath, 'utf8'))
}

function writeJson(filePath, data) {
  writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8')
}

function run(cmd, args, options = {}) {
  return execFileSync(cmd, args, {
    cwd: ROOT,
    stdio: options.capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    encoding: 'utf8',
  })
}

function normalizeVersion(raw) {
  const cleaned = raw.trim().replace(/^v/i, '')
  if (!SEMVER_RE.test(cleaned)) {
    throw new Error(`无效的语义化版本号: "${raw}"（示例: 0.1.0 或 1.0.0-beta.1）`)
  }
  return cleaned
}

function bumpVersion(current, kind) {
  const match = SEMVER_RE.exec(current)
  if (!match) {
    throw new Error(`当前版本号不符合 SemVer 规范: "${current}"`)
  }
  const major = Number(match[1])
  const minor = Number(match[2])
  const patch = Number(match[3])
  if (kind === 'major') return `${major + 1}.0.0`
  if (kind === 'minor') return `${major}.${minor + 1}.0`
  if (kind === 'patch') return `${major}.${minor}.${patch + 1}`
  throw new Error(`不支持的递增类型: ${kind}`)
}

function extractReadmeVersions(readmeText) {
  const badgeMatch = README_BADGE_RE.exec(readmeText)
  if (!badgeMatch) {
    throw new Error('未在 README.md 中找到版本铭牌（Version-v...-E06C66）')
  }
  const sectionMatch = README_SECTION_RE.exec(readmeText)
  if (!sectionMatch) {
    throw new Error('未在 README.md 中找到「## 当前系统版本」代码块')
  }
  return {
    badgeVersion: decodeBadgeVersion(badgeMatch[2]),
    sectionVersion: sectionMatch[2].trim(),
  }
}

function checkVersions(expectTag) {
  const rootPkg = readJson(FILES.rootPkg)
  const serverPkg = readJson(FILES.serverPkg)
  const lockfile = readJson(FILES.lockfile)
  const readmeText = readFileSync(FILES.readme, 'utf8')
  const { badgeVersion, sectionVersion } = extractReadmeVersions(readmeText)

  const versions = {
    'package.json': rootPkg.version,
    'server/package.json': serverPkg.version,
    'package-lock.json (root)': lockfile.version,
    'package-lock.json (packages[""])': lockfile.packages?.['']?.version,
    'package-lock.json (packages["server"])': lockfile.packages?.server?.version,
    'README.md (badge)': badgeVersion,
    'README.md (当前系统版本)': sectionVersion,
  }

  const expected = expectTag ? normalizeVersion(expectTag) : rootPkg.version
  const mismatches = Object.entries(versions).filter(([, val]) => val !== expected)

  if (mismatches.length > 0) {
    console.error(`版本号校验失败，期望统一为 ${expected}，但以下位置不一致：`)
    for (const [label, val] of mismatches) {
      console.error(`  - ${label}: ${val ?? '(缺失)'}`)
    }
    process.exit(1)
  }

  console.log(`版本号校验通过：所有配置文件与 README 均为 ${expected}${expectTag ? `（与标签 ${expectTag} 一致）` : ''}`)
}

function updateVersionFiles(nextVersion) {
  const rootPkg = readJson(FILES.rootPkg)
  rootPkg.version = nextVersion
  writeJson(FILES.rootPkg, rootPkg)

  const serverPkg = readJson(FILES.serverPkg)
  serverPkg.version = nextVersion
  writeJson(FILES.serverPkg, serverPkg)

  const lockfile = readJson(FILES.lockfile)
  lockfile.version = nextVersion
  if (lockfile.packages?.['']) {
    lockfile.packages[''].version = nextVersion
  }
  if (lockfile.packages?.server) {
    lockfile.packages.server.version = nextVersion
  }
  writeJson(FILES.lockfile, lockfile)

  const readmeText = readFileSync(FILES.readme, 'utf8')
  extractReadmeVersions(readmeText)
  const updatedReadme = readmeText
    .replace(README_BADGE_RE, `$1${encodeBadgeVersion(nextVersion)}$3`)
    .replace(README_SECTION_RE, `$1${nextVersion}$3`)
  writeFileSync(FILES.readme, updatedReadme, 'utf8')
}

function assertCleanWorkingTree() {
  const status = run('git', ['status', '--porcelain'], { capture: true }).trim()
  if (status) {
    throw new Error(`当前 Git 工作区存在未提交的修改，请先提交或暂存后再执行发版：\n${status}`)
  }
}

function assertTagNotExists(tagName) {
  const existing = run('git', ['tag', '-l', tagName], { capture: true }).trim()
  if (existing === tagName) {
    throw new Error(`本地 Git 标签 ${tagName} 已存在，请更换版本号或先清理旧标签`)
  }
}

function parseArgs(argv) {
  const opts = {
    check: false,
    expectTag: null,
    syncOnly: false,
    noPush: false,
    skipChecks: false,
    dryRun: false,
    help: false,
    target: null,
  }

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '-h' || arg === '--help') {
      opts.help = true
    } else if (arg === '--check') {
      opts.check = true
    } else if (arg === '--expect-tag') {
      opts.expectTag = argv[++i]
      if (!opts.expectTag) throw new Error('--expect-tag 缺少标签名参数')
    } else if (arg === '--sync-only') {
      opts.syncOnly = true
    } else if (arg === '--no-push') {
      opts.noPush = true
    } else if (arg === '--skip-checks') {
      opts.skipChecks = true
    } else if (arg === '--dry-run') {
      opts.dryRun = true
    } else if (arg.startsWith('-')) {
      throw new Error(`未知参数: ${arg}`)
    } else if (!opts.target) {
      opts.target = arg
    } else {
      throw new Error(`多余的位置参数: ${arg}`)
    }
  }
  return opts
}

async function promptTarget(currentVersion) {
  const terminal = createInterface({ input: process.stdin, output: process.stdout })
  try {
    terminal.setPrompt(`当前版本 ${currentVersion}，请输入目标版本或 patch / minor / major（回车取消）：`)
    terminal.prompt()
    for await (const line of terminal) {
      return line.trim()
    }
  } finally {
    terminal.close()
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2))
  if (opts.help) {
    printHelp()
    return
  }

  if (opts.check) {
    checkVersions(opts.expectTag)
    return
  }

  if (!opts.target && !process.stdin.isTTY) {
    printHelp()
    throw new Error('非交互环境需要指定目标版本或递增类型')
  }

  const currentVersion = readJson(FILES.rootPkg).version
  const target = opts.target ?? await promptTarget(currentVersion)
  if (!target) {
    console.log('已取消发版。')
    return
  }

  const nextVersion = ['patch', 'minor', 'major'].includes(target)
    ? bumpVersion(currentVersion, target)
    : normalizeVersion(target)
  const tagName = `v${nextVersion}`

  console.log(`准备发布版本：${currentVersion} -> ${nextVersion}（Git Tag: ${tagName}）`)

  if (!opts.syncOnly && !opts.dryRun) {
    assertCleanWorkingTree()
    assertTagNotExists(tagName)
  }

  if (opts.dryRun) {
    console.log('[dry-run] 将同步更新以下文件版本号：')
    console.log('  - package.json')
    console.log('  - server/package.json')
    console.log('  - package-lock.json')
    console.log('  - README.md（顶部版本铭牌 + 当前系统版本）')
    if (!opts.syncOnly) {
      if (!opts.skipChecks) console.log('[dry-run] 将执行：npm test && npm run build')
      console.log(`[dry-run] 将执行：git commit -m "chore：发布 ${tagName}"`)
      console.log(`[dry-run] 将执行：git tag -a ${tagName} -m "Release ${tagName}"`)
      if (!opts.noPush) {
        console.log(`[dry-run] 将执行：git push origin HEAD && git push origin ${tagName}`)
      }
    }
    return
  }

  updateVersionFiles(nextVersion)
  console.log(`已同步更新 package.json、server/package.json、package-lock.json 与 README.md 至 ${nextVersion}`)

  checkVersions(tagName)

  if (opts.syncOnly) {
    console.log('已完成版本号同步（--sync-only 模式，未执行提交、打标签与推送）。')
    return
  }

  if (!opts.skipChecks) {
    console.log('正在执行测试与构建校验...')
    run('npm', ['test'])
    run('npm', ['run', 'build'])
  }

  run('git', ['add', 'package.json', 'server/package.json', 'package-lock.json', 'README.md'])
  run('git', ['commit', '-m', `chore：发布 ${tagName}`])
  run('git', ['tag', '-a', tagName, '-m', `Release ${tagName}`])
  console.log(`已创建提交并打上本地标签 ${tagName}`)

  if (opts.noPush) {
    console.log(`--no-push 模式已跳过推送，如需发布请执行：\n  git push origin HEAD && git push origin ${tagName}`)
    return
  }

  run('git', ['push', 'origin', 'HEAD'])
  run('git', ['push', 'origin', tagName])
  console.log(`发布完成：已推送提交与标签 ${tagName} 至 origin`)
}

try {
  await main()
} catch (error) {
  console.error(`\n[release] 失败：${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
}
