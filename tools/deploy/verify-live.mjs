#!/usr/bin/env node
/**
 * 线上部署验证（deploy:verify）
 *
 * 1) 线上 index.html 的主入口与本地 dist 一致（证明线上就是本次构建）；
 * 2) 六条 Pages 入口路由用 Chromium 回归：渲染成功、无 console/pageerror；
 * 3) 可选 --wait 在部署完成前轮询，直到线上入口与本地一致。
 *
 * 用法：
 *   node tools/deploy/verify-live.mjs
 *   node tools/deploy/verify-live.mjs --wait 120
 *   node tools/deploy/verify-live.mjs --url https://honeyj619.github.io/IJX_Platform/ --skip-hash
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const DEFAULT_URL = 'https://honeyj619.github.io/IJX_Platform/'

const ROUTES = [
  { name: '下载页', path: 'download', expect: ['download'] },
  { name: 'App 首页', path: 'app/prototype/', expect: ['app/prototype'] },
  { name: 'App 消息', path: 'app/prototype/message', expect: ['app/prototype/message'] },
  { name: 'PC 客户端', path: 'pc_client', expect: ['pc_client', '/login'] },
  { name: 'PC Web', path: 'pc_web', expect: ['pc_web', '/login'] },
  { name: '管理后台', path: 'admin', expect: ['admin'] },
]

function parseArgs(argv) {
  const options = { url: DEFAULT_URL, dist: 'dist', skipHash: false, waitSeconds: 0 }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--url') options.url = argv[(i += 1)]
    else if (arg === '--dist') options.dist = argv[(i += 1)]
    else if (arg === '--skip-hash') options.skipHash = true
    else if (arg === '--wait') options.waitSeconds = Number(argv[(i += 1)] || 0)
    else throw new Error(`未知参数：${arg}`)
  }
  options.url = options.url.replace(/\/+$/, '') + '/'
  return options
}

const entryRefOf = (html) => {
  const match = html.match(/(?:src)="([^"]*assets\/(?:index|main)-[^"]+\.js)"/)
  return match ? match[1] : null
}

async function fetchIndex(url) {
  const response = await fetch(url, { redirect: 'follow' })
  return { status: response.status, body: await response.text() }
}

async function waitForMatch(url, expected, seconds) {
  const deadline = Date.now() + seconds * 1000
  let last = null
  while (Date.now() < deadline) {
    try {
      const live = await fetchIndex(url)
      last = live
      if (live.status === 200 && entryRefOf(live.body) === expected) return live
    } catch {
      // 网络抖动或部署中，继续等
    }
    await new Promise((resolve) => setTimeout(resolve, 5000))
  }
  return last
}

async function browserChecks(baseUrl) {
  const { getChromium, getChromePath } = await import('../harness/env.mjs')
  const chromium = getChromium()
  const chromePath = getChromePath()
  const failures = []
  const browser = await chromium.launch({
    headless: true,
    executablePath: chromePath,
    args: ['--no-proxy-server', '--proxy-bypass-list=*'],
  })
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
      const response = await page.goto(baseUrl + route.path, { waitUntil: 'domcontentloaded', timeout: 30_000 })
      await page.waitForTimeout(1800)
      const finalPath = new URL(page.url()).pathname
      const rendered = await page.evaluate(() => {
        const root = document.querySelector('#root')
        return Boolean(root && root.childElementCount > 0)
      })
      const routeOk = route.expect.some((item) => finalPath.includes(item))
      if (rendered && routeOk && errors.length === 0) {
        const note = response && response.status() !== 200 ? '（经 404.html 回退）' : ''
        console.log(`PASS | ${route.name} | ${finalPath} ${note}`.trimEnd())
      } else {
        const detail = !rendered ? '页面未渲染' : !routeOk ? `最终路由不符：${finalPath}` : errors.join('; ')
        failures.push(`${route.name}: ${detail}`)
        console.log(`FAIL | ${route.name} | ${detail}`)
      }
      await context.close()
    }
  } finally {
    await browser.close()
  }
  return failures
}

try {
  const options = parseArgs(process.argv.slice(2))
  const distIndex = path.resolve(repoRoot, options.dist, 'index.html')
  const localEntry = fs.existsSync(distIndex) ? entryRefOf(fs.readFileSync(distIndex, 'utf8')) : null

  let live = null
  if (options.waitSeconds > 0) {
    console.log(`[deploy:verify] 等待线上入口变为 ${localEntry || '（本地无 dist）'}，最多 ${options.waitSeconds}s`)
    live = await waitForMatch(options.url, localEntry, options.waitSeconds)
  } else {
    live = await fetchIndex(options.url)
  }

  if (!live || live.status !== 200) throw new Error(`线上首页不可用：HTTP ${live ? live.status : '无响应'}`)
  const liveEntry = entryRefOf(live.body)
  if (!live.body.includes('id="root"')) throw new Error('线上 index.html 缺少 #root 挂载点')

  if (options.skipHash) {
    console.log('[deploy:verify] 跳过入口 hash 对比（--skip-hash）')
  } else if (!localEntry) {
    console.warn(`[deploy:verify] 本地 ${options.dist}/index.html 不存在或未找到入口，跳过 hash 对比；先执行 npm run build:pages`)
  } else if (liveEntry !== localEntry) {
    throw new Error(`线上入口与本地不一致：\n  本地：${localEntry}\n  线上：${liveEntry}\n（部署可能未完成或未触发，可加 --wait 或先确认 Actions 状态）`)
  } else {
    console.log(`[deploy:verify] 线上入口与本地一致：${liveEntry}`)
  }

  console.log('[deploy:verify] 线上路由回归：')
  const failures = await browserChecks(options.url)
  if (failures.length) {
    console.error(`\n[deploy:verify] 失败 ${failures.length} 项：`)
    failures.forEach((item) => console.error('  - ' + item))
    process.exitCode = 1
  } else {
    console.log(`\n[deploy:verify] 线上验证通过：${options.url}`)
  }
} catch (error) {
  console.error('[deploy:verify] ' + error.message)
  process.exitCode = 1
}
