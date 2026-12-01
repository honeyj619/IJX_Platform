#!/usr/bin/env node
/**
 * Pages base 静态验收（check:pages-base）
 *
 * 覆盖 docs/HARNESS_MAP.md §6 的六条入口路由：
 *   1) 产物断言（复用 tools/build/pages.mjs）；
 *   2) 起本地静态服务模拟 GitHub Pages：base 前缀 + 404.html 深链回退；
 *   3) base 根路径 200/应用外壳、入口资源 200、六条深链走回退或直出；
 *   4) --browser 时用 Chromium 逐条深链，断言 404 回退后路由恢复、渲染成功、无 console/pageerror。
 *
 * 用法：
 *   node tools/build/pages.mjs && node tools/prototype/verify-pages-base.mjs
 *   node tools/prototype/verify-pages-base.mjs --build --browser
 */
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { buildPages, collectPagesProblems, repoRoot } from '../build/pages.mjs'

const DEFAULT_BASE = '/IJX_Platform/'

const ROUTES = [
  { name: '下载页', path: 'download', expect: ['download'] },
  { name: 'App 首页', path: 'app/prototype/', expect: ['app/prototype'] },
  { name: 'App 消息', path: 'app/prototype/message', expect: ['app/prototype/message'] },
  { name: 'PC 客户端', path: 'pc_client', expect: ['pc_client', '/login'] },
  { name: 'PC Web', path: 'pc_web', expect: ['pc_web', '/login'] },
  { name: '管理后台', path: 'admin', expect: ['admin'] },
]

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.map': 'application/json',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
}

function parseArgs(argv) {
  const options = { base: DEFAULT_BASE, outDir: 'dist', build: false, browser: false }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--base') options.base = argv[(i += 1)]
    else if (arg === '--out-dir') options.outDir = argv[(i += 1)]
    else if (arg === '--build') options.build = true
    else if (arg === '--browser') options.browser = true
    else throw new Error(`未知参数：${arg}`)
  }
  if (!/^\/.+\/$/.test(options.base)) throw new Error(`base 必须以 / 开头并以 / 结尾：${options.base}`)
  return options
}

function startServer(distDir, base) {
  const indexFile = path.join(distDir, 'index.html')
  const fallbackFile = path.join(distDir, '404.html')

  const sendFile = (file, res) => {
    const body = fs.readFileSync(file)
    res.writeHead(200, { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' })
    res.end(body)
  }

  const server = http.createServer((req, res) => {
    const pathname = decodeURIComponent((req.url || '/').split('?')[0])
    if (!pathname.startsWith(base)) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
      res.end('not under base')
      return
    }
    if (pathname === base || pathname === base.slice(0, -1)) {
      sendFile(indexFile, res)
      return
    }
    const target = path.join(distDir, pathname.slice(base.length))
    if (fs.existsSync(target) && fs.statSync(target).isFile()) {
      sendFile(target, res)
      return
    }
    // GitHub Pages 行为：未命中的路径返回 404.html
    res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' })
    res.end(fs.readFileSync(fallbackFile))
  })

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, origin: `http://127.0.0.1:${server.address().port}` })
    })
  })
}

async function fetchText(url) {
  const response = await fetch(url, { redirect: 'manual' })
  return { status: response.status, body: await response.text() }
}

async function collectBrowserFailures(origin, base) {
  const { getChromium, getChromePath } = await import('../harness/env.mjs')
  const chromium = getChromium()
  const chromePath = getChromePath()
  const browser = await chromium.launch({
    headless: true,
    executablePath: chromePath,
    args: ['--no-proxy-server', '--proxy-bypass-list=*'],
  })
  const results = []
  try {
    for (const route of ROUTES) {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
      const page = await context.newPage()
      const errors = []
      page.on('pageerror', (error) => errors.push('pageerror: ' + error.message))
      page.on('console', (message) => {
        if (message.type() !== 'error') return
        if (/favicon|Failed to load resource/i.test(message.text())) return
        errors.push('console: ' + message.text())
      })
      const response = await page.goto(`${origin}${base}${route.path}`, { waitUntil: 'domcontentloaded', timeout: 30_000 })
      await page.waitForTimeout(1800)
      const finalPath = new URL(page.url()).pathname
      const rendered = await page.evaluate(() => {
        const root = document.querySelector('#root')
        return Boolean(root && root.childElementCount > 0)
      })
      const routeOk = route.expect.some((item) => finalPath.includes(item))
      const fallback = response && response.status() !== 200
      results.push({
        name: route.name,
        ok: rendered && routeOk && errors.length === 0,
        detail: !rendered ? '页面未渲染' : !routeOk ? `最终路由不符：${finalPath}` : errors.join('; '),
        note: fallback ? '（经 404.html 回退）' : '',
      })
      await context.close()
    }
  } finally {
    await browser.close()
  }
  return results
}

const failures = []
const pass = (name, detail = '') => console.log(`PASS | ${name}${detail ? ' | ' + detail : ''}`)
const fail = (name, detail = '') => {
  failures.push(`${name}: ${detail}`)
  console.log(`FAIL | ${name}${detail ? ' | ' + detail : ''}`)
}

try {
  const options = parseArgs(process.argv.slice(2))
  const distDir = path.resolve(repoRoot, options.outDir)

  if (options.build) {
    console.log(`[pages-base] 先构建：base=${options.base} outDir=${options.outDir}`)
    buildPages({ base: options.base, outDir: options.outDir })
  }

  if (!fs.existsSync(path.join(distDir, 'index.html'))) {
    throw new Error(`缺少 ${path.join(options.outDir, 'index.html')}，先执行 node tools/build/pages.mjs`)
  }

  const { problems, warnings } = collectPagesProblems(distDir, options.base)
  warnings.forEach((warning) => console.log(`WARN | ${warning}`))
  if (problems.length) problems.forEach((problem) => fail('产物断言', problem))
  else pass('产物断言', '入口资源 / .nojekyll / 404.html')

  const { server, origin } = await startServer(distDir, options.base)
  try {
    const root = await fetchText(`${origin}${options.base}`)
    if (root.status !== 200 || !root.body.includes('id="root"')) {
      fail('base 根路径', `HTTP ${root.status}`)
    } else {
      pass('base 根路径', 'HTTP 200 + 应用外壳')
    }

    const refs = [...root.body.matchAll(/(?:src|href)="([^"]+)"/g)]
      .map((match) => match[1])
      .filter((ref) => !/^(?:https?:)?\/\//.test(ref) && !ref.startsWith('data:') && ref.startsWith(options.base))
    for (const ref of refs) {
      const resource = await fetchText(`${origin}${ref}`)
      if (resource.status !== 200 || resource.body.length === 0) fail('入口资源', `${ref} → HTTP ${resource.status}`)
    }
    if (refs.length) pass('入口资源', `${refs.length} 个静态引用均为 HTTP 200`)

    for (const route of ROUTES) {
      const result = await fetchText(`${origin}${options.base}${route.path}`)
      if (result.status === 200 && result.body.includes('id="root"')) {
        pass(`路由 ${route.name}`, '直出应用外壳')
      } else if (result.status === 404 && result.body.includes(`location.replace('${options.base}')`)) {
        pass(`路由 ${route.name}`, '404.html 深链回退')
      } else {
        fail(`路由 ${route.name}`, `HTTP ${result.status}，且未命中 404 回退`)
      }
    }

    if (options.browser) {
      console.log('[pages-base] Chromium 深链回归：')
      const results = await collectBrowserFailures(origin, options.base)
      for (const item of results) {
        if (item.ok) pass(`深链 ${item.name}`, item.note)
        else fail(`深链 ${item.name}`, item.detail)
      }
    }

    if (failures.length) {
      console.error(`\n[pages-base] 失败 ${failures.length} 项：`)
      failures.forEach((item) => console.error('  - ' + item))
      process.exitCode = 1
    } else {
      console.log(`\n[pages-base] 全部通过（base=${options.base}）`)
    }
  } finally {
    server.close()
  }
} catch (error) {
  console.error('[pages-base] ' + error.message)
  process.exitCode = 1
}
