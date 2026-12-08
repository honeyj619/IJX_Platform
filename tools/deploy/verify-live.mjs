#!/usr/bin/env node
/**
 * 线上部署验证（deploy:verify）
 *
 * 1) 线上可达性：index.html 200、含 #root、主入口 JS 资产 200 且非空；
 * 2) 内容断言（默认）：从本地 dist 的 JS 抽取字符串字面量样本（过滤 assets/ 路径、
 *    静态资源与 URL），抓取线上入口及其引用的全部 chunk，比对命中率 ≥ 90%。
 *    同一份源码在本地 Windows 与 CI 的 esbuild 产物只有 hash / chunk 名差异，
 *    字符串内容一致，因此默认不再以"入口 hash 与本地 dist 一致"作为上线依据；
 * 3) 六条 Pages 入口路由用 Chromium 回归：渲染成功、无 console/pageerror；
 * 4) 可选 --wait 在部署完成前轮询，直到内容断言通过（--hash 模式则等入口 hash 一致）。
 * 5) 输出末行固定打印 VERIFY_EXIT=0/1：pwsh / 管道包装下进程退出码可能被 stderr
 *    重定向产物污染，调用方以标记行为准。
 *
 * 用法：
 *   node tools/deploy/verify-live.mjs
 *   node tools/deploy/verify-live.mjs --wait 120
 *   node tools/deploy/verify-live.mjs --hash      # 严格模式：入口 hash 必须与本地 dist 一致（旧行为）
 *   node tools/deploy/verify-live.mjs --url https://honeyj619.github.io/IJX_Platform/ --dist dist
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const DEFAULT_URL = 'https://honeyj619.github.io/IJX_Platform/'

const CONTENT_PARITY_THRESHOLD = 0.9
const SAMPLE_LIMIT = 240
const MAX_LIVE_ASSETS = 80
// 单次 fetch 超时：线上入口 bundle 约 1MB，弱网实测拉取 ~14s，15s 边界抖动会造成内容断言误报
const FETCH_TIMEOUT_MS = 30_000

const ROUTES = [
  { name: '下载页', path: 'download', expect: ['download'] },
  { name: 'App 首页', path: 'app/prototype/', expect: ['app/prototype'] },
  { name: 'App 消息', path: 'app/prototype/message', expect: ['app/prototype/message'] },
  { name: 'PC 客户端', path: 'pc_client', expect: ['pc_client', '/login'] },
  { name: 'PC Web', path: 'pc_web', expect: ['pc_web', '/login'] },
  { name: '管理后台', path: 'admin', expect: ['admin'] },
]

function parseArgs(argv) {
  const options = { url: DEFAULT_URL, dist: 'dist', hash: false, skipHashAlias: false, waitSeconds: 0 }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--url') options.url = argv[(i += 1)]
    else if (arg === '--dist') options.dist = argv[(i += 1)]
    else if (arg === '--hash') options.hash = true
    else if (arg === '--skip-hash') options.skipHashAlias = true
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

async function fetchText(url) {
  const response = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) })
  return { status: response.status, body: await response.text() }
}

async function fetchIndex(url) {
  return fetchText(url)
}

/** 从 JS 源码里抽取字符串字面量（双引号 / 单引号，长度 8-300）。 */
function extractStringLiterals(source) {
  const literals = []
  const re = /"((?:[^"\\\n]|\\.)+)"|'((?:[^'\\\n]|\\.)+)'/g
  let match
  while ((match = re.exec(source)) !== null) {
    const raw = match[1] ?? match[2]
    if (raw && raw.length >= 8 && raw.length <= 300) literals.push(raw)
  }
  return literals
}

/** 过滤掉随构建 hash / 路径变化的"伪内容"样本（资产路径、静态资源名、URL 等）。 */
function isSampleable(text) {
  if (/assets\//i.test(text)) return false
  if (/\.(js|mjs|cjs|css|png|jpe?g|webp|gif|svg|ico|woff2?|ttf|otf|map|json|html|wasm)(?:[?#]|$)/i.test(text)) return false
  if (/^https?:\/\//i.test(text)) return false
  if (/sourceMappingURL|sourcemap/i.test(text)) return false
  return true
}

/** 从本地 dist/assets/*.js 收集字符串样本（按长度降序取最具新闻性的前 SAMPLE_LIMIT 条）。 */
function collectLocalSample(distDir) {
  const assetsDir = path.join(distDir, 'assets')
  if (!fs.existsSync(assetsDir)) return []
  const files = fs.readdirSync(assetsDir).filter((file) => file.endsWith('.js'))
  const seen = new Set()
  for (const file of files) {
    let content = ''
    try {
      content = fs.readFileSync(path.join(assetsDir, file), 'utf8')
    } catch {
      continue
    }
    for (const literal of extractStringLiterals(content)) {
      if (!isSampleable(literal)) continue
      seen.add(literal)
    }
  }
  const all = [...seen]
  all.sort((a, b) => b.length - a.length)
  return all.slice(0, SAMPLE_LIMIT)
}

/** 抓取线上入口及其（递归）引用的全部 JS chunk，拼成一份"线上内容文本"。 */
async function collectLiveBundle(baseUrl, entryRef) {
  const entryUrl = new URL(entryRef, baseUrl).toString()
  const visited = new Set()
  const parts = []
  let totalBytes = 0
  const queue = [entryUrl]
  while (queue.length > 0 && visited.size < MAX_LIVE_ASSETS && totalBytes < 12_000_000) {
    const url = queue.shift()
    if (visited.has(url)) continue
    visited.add(url)
    let page
    try {
      page = await fetchText(url)
    } catch {
      continue
    }
    if (page.status !== 200 || !page.body) continue
    parts.push(page.body)
    totalBytes += page.body.length
    const refs = page.body.match(/(?:[\w./@~-]*assets\/)?[\w@~-]+-[A-Za-z0-9_-]{8}\.js/g) || []
    for (const ref of refs) {
      try {
        const next = new URL(ref, url).toString()
        if (next.startsWith(baseUrl) && !visited.has(next)) queue.push(next)
      } catch {
        // 非法引用跳过
      }
    }
  }
  return { text: parts.join('\n'), assetCount: visited.size, entryUrl }
}

function contentParity(sample, liveText) {
  const missing = []
  let matched = 0
  for (const literal of sample) {
    if (liveText.includes(literal)) matched += 1
    else if (missing.length < 8) missing.push(literal)
  }
  const ratio = sample.length ? matched / sample.length : 1
  return { matched, total: sample.length, ratio, missing }
}

/**
 * --wait 轮询：hash 模式等入口 hash 一致；内容模式等内容断言 ≥90% 通过
 * （无本地样本时退化为等 index 可用 + 主入口存在）。
 */
async function waitForLive(options, { localEntry, sample }) {
  const deadline = Date.now() + options.waitSeconds * 1000
  let last = null
  while (Date.now() < deadline) {
    try {
      const index = await fetchIndex(options.url)
      const entryRef = index.status === 200 ? entryRefOf(index.body) : null
      if (index.status === 200 && entryRef) {
        if (options.hash) {
          if (localEntry && entryRef === localEntry) return { live: index, liveEntry: entryRef }
        } else if (!sample.length) {
          return { live: index, liveEntry: entryRef }
        } else {
          const bundle = await collectLiveBundle(options.url, entryRef)
          const parity = contentParity(sample, bundle.text)
          if (parity.ratio >= CONTENT_PARITY_THRESHOLD) return { live: index, liveEntry: entryRef, bundle, parity }
          last = { live: index, liveEntry: entryRef, bundle, parity }
        }
      }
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

let exitCode = 1
try {
  const options = parseArgs(process.argv.slice(2))
  if (options.skipHashAlias) {
    console.warn('[deploy:verify] --skip-hash 为向后兼容别名：默认已是内容断言，不再做 hash 对比（严格 hash 请加 --hash）')
  }

  const distDir = path.resolve(repoRoot, options.dist)
  const distIndex = path.join(distDir, 'index.html')
  const localEntry = fs.existsSync(distIndex) ? entryRefOf(fs.readFileSync(distIndex, 'utf8')) : null
  const sample = options.hash ? [] : collectLocalSample(distDir)
  if (!options.hash && !sample.length) {
    console.warn(`[deploy:verify] 本地 ${options.dist}/assets 无 JS 样本（先执行 npm run build:pages），内容断言退化为可达性 + 路由回归`)
  }

  let waited = null
  if (options.waitSeconds > 0) {
    const criterion = options.hash
      ? `入口 hash = ${localEntry || '（本地无 dist）'}`
      : sample.length
        ? `内容断言 ≥ ${CONTENT_PARITY_THRESHOLD * 100}% 命中`
        : '线上入口可用'
    console.log(`[deploy:verify] 轮询线上（最多 ${options.waitSeconds}s）：${criterion}`)
    waited = await waitForLive(options, { localEntry, sample })
  }

  const live = waited ? waited.live : await fetchIndex(options.url)
  if (!live || live.status !== 200) throw new Error(`线上首页不可用：HTTP ${live ? live.status : '无响应'}`)
  const liveEntry = waited ? waited.liveEntry : entryRefOf(live.body)
  if (!live.body.includes('id="root"')) throw new Error('线上 index.html 缺少 #root 挂载点')
  if (!liveEntry) throw new Error('线上 index.html 未找到主入口 JS 引用')

  const entryFetch = await fetchText(new URL(liveEntry, options.url).toString())
  if (entryFetch.status !== 200 || !entryFetch.body.trim()) {
    throw new Error(`线上主入口资产不可用：HTTP ${entryFetch.status}`)
  }

  if (options.hash) {
    if (!localEntry) throw new Error(`--hash 模式需要本地 ${options.dist}/index.html（先执行 npm run build:pages）`)
    if (liveEntry !== localEntry) {
      throw new Error(
        `线上入口与本地不一致：\n  本地：${localEntry}\n  线上：${liveEntry}\n` +
          '（esbuild 本地/CI 产物 hash 可非确定，这是 --hash 严格模式的固有假警报；默认内容断言即为此设计。部署未完成时可用 --wait 重试）',
      )
    }
    console.log(`[deploy:verify] hash 模式：线上入口与本地一致：${liveEntry}`)
  } else if (sample.length) {
    const bundle = waited && waited.bundle ? waited.bundle : await collectLiveBundle(options.url, liveEntry)
    const parity = waited && waited.parity ? waited.parity : contentParity(sample, bundle.text)
    if (parity.ratio < CONTENT_PARITY_THRESHOLD) {
      const missingList = parity.missing.map((item) => `    - ${JSON.stringify(item.slice(0, 60))}`).join('\n')
      throw new Error(
        `线上内容断言未通过：命中 ${parity.matched}/${parity.total}（${(parity.ratio * 100).toFixed(1)}% < ${CONTENT_PARITY_THRESHOLD * 100}%）\n` +
          `  抽查缺失样本：\n${missingList}\n  （线上可能仍是旧构建：确认 Actions 完成后用 --wait 重试）`,
      )
    }
    console.log(
      `[deploy:verify] 内容断言通过：字符串样本命中 ${parity.matched}/${parity.total}（${(parity.ratio * 100).toFixed(1)}%），线上 JS 资产 ${bundle.assetCount} 个`,
    )
  } else {
    console.log('[deploy:verify] 无本地样本，跳过内容断言（仅可达性 + 路由回归）')
  }

  console.log('[deploy:verify] 线上路由回归：')
  const failures = await browserChecks(options.url)
  if (failures.length) {
    console.error(`\n[deploy:verify] 失败 ${failures.length} 项：`)
    failures.forEach((item) => console.error('  - ' + item))
    exitCode = 1
  } else {
    console.log(`\n[deploy:verify] 线上验证通过：${options.url}`)
    exitCode = 0
  }
} catch (error) {
  console.error('[deploy:verify] ' + error.message)
  exitCode = 1
} finally {
  console.log(`VERIFY_EXIT=${exitCode}`)
  process.exitCode = exitCode
}
