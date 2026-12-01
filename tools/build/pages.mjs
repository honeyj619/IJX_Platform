#!/usr/bin/env node
/**
 * GitHub Pages 正式 base 构建（替代 docs/HARNESS_MAP.md §6 的手工命令）
 *
 * 用法：
 *   node tools/build/pages.mjs                          # base=/IJX_Platform/，产物 dist/
 *   node tools/build/pages.mjs --base /IJX_Platform/ --out-dir dist
 *   node tools/build/pages.mjs --no-assert              # 只构建，不校验产物
 *
 * 产物断言：入口资源带 base 前缀且文件存在；.nojekyll 与 404.html 存在；
 * 404.html 的深链回退目标与 base 一致。
 */
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const viteEntry = path.join(repoRoot, 'node_modules', 'vite', 'bin', 'vite.js')
const DEFAULT_BASE = '/IJX_Platform/'

function parseArgs(argv) {
  const options = { base: process.env.VITE_BASE || DEFAULT_BASE, outDir: 'dist', assert: true }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--base') options.base = argv[(i += 1)]
    else if (arg === '--out-dir') options.outDir = argv[(i += 1)]
    else if (arg === '--no-assert') options.assert = false
    else throw new Error(`未知参数：${arg}`)
  }
  if (!/^\/.+\/$/.test(options.base)) throw new Error(`base 必须以 / 开头并以 / 结尾：${options.base}`)
  return options
}

export function collectPagesProblems(outDir, base) {
  const problems = []
  const warnings = []
  const indexFile = path.join(outDir, 'index.html')
  if (!fs.existsSync(indexFile)) return { problems: [`缺少构建入口：${indexFile}`], warnings }

  const html = fs.readFileSync(indexFile, 'utf8')
  if (!html.includes('id="root"')) problems.push('index.html 缺少 #root 挂载点')

  const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((match) => match[1])
  const localRefs = refs.filter((ref) => !/^(?:https?:)?\/\//.test(ref) && !ref.startsWith('data:'))
  // 未带 base 前缀：产物里确实存在的算泄漏（阻断）；产物里不存在的属悬空引用（只警告）
  for (const ref of localRefs.filter((item) => !item.startsWith(base))) {
    const rel = ref.replace(/^\//, '').split(/[?#]/)[0]
    if (rel && fs.existsSync(path.join(outDir, rel))) problems.push(`入口资源缺少 base 前缀：${ref}`)
    else warnings.push(`悬空静态引用（无 base 前缀且产物不存在）：${ref}`)
  }

  // Vite 产物资源必须存在；其它静态引用（favicon 等）缺失只记为警告，不阻断发布
  for (const ref of localRefs.filter((item) => item.startsWith(base))) {
    const rel = ref.slice(base.length).split(/[?#]/)[0]
    if (!rel) continue
    if (!fs.existsSync(path.join(outDir, rel))) {
      if (rel.startsWith('assets/')) problems.push(`入口资源不存在：${ref}`)
      else warnings.push(`静态引用不存在（不阻断）：${ref}`)
    }
  }

  if (!fs.existsSync(path.join(outDir, '.nojekyll'))) {
    problems.push('缺少 .nojekyll（GitHub Pages 会忽略下划线开头的路径）')
  }

  const fallbackFile = path.join(outDir, '404.html')
  if (!fs.existsSync(fallbackFile)) {
    problems.push('缺少 404.html（SPA 深链回退）')
  } else {
    const expected = `location.replace('${base}')`
    if (!fs.readFileSync(fallbackFile, 'utf8').includes(expected)) {
      problems.push(`404.html 回退地址与 base 不一致（期望包含 ${expected}）`)
    }
  }

  return { problems, warnings }
}

export function buildPages({ base, outDir, assert = true } = {}) {
  if (!fs.existsSync(viteEntry)) throw new Error(`找不到 vite：${viteEntry}（先在本目录 npm install）`)

  const distDir = path.resolve(repoRoot, outDir)
  const result = spawnSync(
    process.execPath,
    [viteEntry, 'build', '--config', 'vite.react.config.mjs', '--configLoader', 'runner',
      '--outDir', outDir, '--emptyOutDir'],
    { cwd: repoRoot, env: { ...process.env, VITE_BASE: base }, stdio: 'inherit' }
  )
  if (result.status !== 0) throw new Error(`vite build 失败，退出码 ${result.status}`)

  const assertions = assert ? collectPagesProblems(distDir, base) : { problems: [], warnings: [] }
  return { distDir, base, ...assertions }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  try {
    const options = parseArgs(process.argv.slice(2))
    console.log(`[build:pages] base=${options.base} outDir=${options.outDir}`)
    const { problems, warnings } = buildPages(options)
    warnings.forEach((warning) => console.warn("[build:pages] 警告：" + warning))
    if (problems.length) {
      console.error('[build:pages] 产物断言失败：')
      problems.forEach((problem) => console.error('  - ' + problem))
      process.exit(1)
    }
    console.log('[build:pages] 产物断言通过（入口资源、.nojekyll、404.html）')
  } catch (error) {
    console.error('[build:pages] ' + error.message)
    process.exit(1)
  }
}
