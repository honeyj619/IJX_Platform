#!/usr/bin/env node
/**
 * 预览服务统一入口（所有 agent 共用，配合 Agents.md §2.2）
 *
 * 目的：把「每次都要检查预览」的成本压到最低——
 *   - 探测很便宜（只看端口 + 进程，毫秒级）；
 *   - 有预览且是这份仓库的，就直接沿用，绝不重复起第二个；
 *   - 没预览才拉起，并写成常驻进程（本轮结束、会话结束都不关）。
 * 源码改动由 Vite HMR 自动推送，同目录改代码不需要重启。
 *
 * 归属判定三级：进程命令行（CIM）→ 仓库身份探针（Vite /@fs 的本仓库 package.json）→ 状态文件。
 * 端口探测（netstat）失败时不再静默当作「没有预览」，而是用 HTTP 探针兜底并可区分退出码。
 *
 * 用法：
 *   node tools/preview/preview.mjs ensure [--json]   # 有就沿用、没有就启动（每轮跑这一条即可）
 *   node tools/preview/preview.mjs status [--json]   # 只看当前状态与地址
 *   node tools/preview/preview.mjs stop              # 显式关闭（默认不要关）
 *   node tools/preview/preview.mjs restart           # 改了 vite 配置/依赖后才需要
 *
 * 端口可用 PREVIEW_PORT 覆盖，默认 5173；探针路径可用 PREVIEW_PROBE_PATH 覆盖，默认 /download。
 *
 * 退出码：
 *   0 正常（ensure 已沿用/已启动；status 有预览）
 *   1 启动失败
 *   2 端口被其它进程占用，且无法确认是本仓库
 *   3 端口在听但页面打不开
 *   4 status：没有预览在跑
 *   5 端口探测不可用（且 HTTP 也无法确认）
 */
import { execFileSync, spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const PORT = Number(process.env.PREVIEW_PORT || 5173)
const BASE = `http://127.0.0.1:${PORT}`
const STATE_FILE = path.join(root, '.preview-state.json')
const LOG_FILE = path.join(root, '.dev-server.log')
const viteEntry = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js')
const ROOT_LOWER = root.toLowerCase()
const JSON_OUTPUT = process.argv.includes('--json')

const readState = () => {
  try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) } catch { return null }
}
const writeState = (state) => fs.writeFileSync(STATE_FILE, `${JSON.stringify(state, null, 2)}\n`, 'utf8')
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** 带显式超时的 fetch，避免残留 AbortSignal.timeout 计时器导致退出异常 */
async function timedFetch(target, timeoutMs) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(target, { signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

/** 端口监听者 PID；返回 { ok, pids, error }，不再把探测失败当成「没有预览」 */
function probePort() {
  try {
    const out = execFileSync('netstat', ['-ano'], { encoding: 'utf8', timeout: 8000 })
    const pids = new Set()
    for (const line of out.split(/\r?\n/)) {
      const cols = line.trim().split(/\s+/)
      if (cols.length < 5 || cols[0] !== 'TCP') continue
      if (cols[3] !== 'LISTENING') continue
      if (!cols[1].endsWith(`:${PORT}`)) continue
      const pid = Number(cols[4])
      if (pid > 0) pids.add(pid)
    }
    return { ok: true, pids: [...pids], error: '' }
  } catch (error) {
    return { ok: false, pids: [], error: error.message }
  }
}

function processInfo(pid) {
  try {
    const script = [
      '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
      `$p = Get-CimInstance Win32_Process -Filter "ProcessId=${pid}"`,
      'if (-not $p) { exit 0 }',
      `$s = (Get-Process -Id ${pid} -ErrorAction SilentlyContinue).StartTime`,
      "@{ startedAt = if ($s) { $s.ToString('yyyy-MM-dd HH:mm:ss') } else { '' }; commandLine = $p.CommandLine } | ConvertTo-Json -Compress",
    ].join('; ')
    const out = execFileSync('powershell', ['-NoProfile', '-Command', script], { encoding: 'utf8', timeout: 12000 }).trim()
    if (!out) return null
    const parsed = JSON.parse(out)
    return { pid, startedAt: parsed.startedAt || '', commandLine: parsed.commandLine || '' }
  } catch {
    // 进程存在但取不到命令行时，退化为只确认存活
    try { process.kill(pid, 0); return { pid, startedAt: '', commandLine: '' } } catch { return null }
  }
}

/** HTTP 探针：默认先 /download，再 /；status 用短超时，ensure 等启动用长超时 */
async function probeHttp({ waitMs = 4000, intervalMs = 400 } = {}) {
  const paths = [process.env.PREVIEW_PROBE_PATH || '/download', '/']
  const deadline = Date.now() + waitMs
  let last = { ok: false, status: 0, path: paths[0] }
  while (Date.now() < deadline) {
    for (const probePath of paths) {
      try {
        const response = await timedFetch(BASE + probePath, 2500)
        if (response.ok) return { ok: true, status: response.status, path: probePath }
        last = { ok: false, status: response.status, path: probePath }
      } catch {
        last = { ok: false, status: 0, path: probePath }
      }
    }
    await sleep(intervalMs)
  }
  return last
}

/**
 * 仓库身份探针：Vite 开发服务器会把本仓库的 package.json 通过 /@fs 暴露出来。
 * 强身份 = repo-package（路径就是本仓库根）；弱身份 = vite-client（只证明是 Vite）。
 */
async function probeRepoIdentity() {
  const rootPath = root.replace(/\\/g, '/')
  try {
    const response = await timedFetch(`${BASE}/@fs/${rootPath}/package.json`, 4000)
    if (response.ok) {
      const payload = await response.json().catch(() => null)
      if (payload && payload.name === 'workspace') return 'repo-package'
    }
  } catch {
    // 继续尝试弱身份
  }
  try {
    const response = await timedFetch(`${BASE}/@vite/client`, 4000)
    if (response.ok) return 'vite-client'
  } catch {
    // 无法确认
  }
  return null
}

function describe(pid) {
  const info = processInfo(pid)
  const commandLine = info?.commandLine || ''
  const ownedByRepo = commandLine.toLowerCase().includes(ROOT_LOWER)
  const isVite = commandLine.toLowerCase().includes('vite')
  return {
    pid,
    port: PORT,
    url: BASE,
    startedAt: info?.startedAt || '',
    ownedByRepo,
    isVite,
    commandLine: commandLine.slice(0, 220),
  }
}

function emit(report, extra = '') {
  if (JSON_OUTPUT) {
    console.log(JSON.stringify({ ...report, extra }, null, 2))
    return
  }
  const lines = [
    `预览地址：${report.url}`,
    `端口：${report.port}　PID：${report.pid ?? '无'}`,
    `启动时间：${report.startedAt || '未知'}`,
    `归属：${report.ownedByRepo ? '本仓库' : '非本仓库或取不到命令行'}`,
    `身份校验：${report.verifiedBy || '未确认'}`,
    `状态：${report.alive ? '运行中' : '未运行'}${extra ? `　${extra}` : ''}`,
  ]
  console.log(lines.join('\n'))
}

function startDetached() {
  if (!fs.existsSync(viteEntry)) {
    console.error(`找不到 vite：${viteEntry}（先在本目录 npm install）`)
    return null
  }
  const log = fs.openSync(LOG_FILE, 'a')
  const child = spawn(process.execPath, [
    viteEntry,
    '--config', 'vite.react.config.mjs',
    '--configLoader', 'runner',
    '--host', '127.0.0.1',
    '--port', String(PORT),
    '--strictPort',
  ], { cwd: root, detached: true, stdio: ['ignore', log, log] })
  child.unref()
  fs.closeSync(log)
  return child.pid
}

async function ensure() {
  const probe = probePort()

  if (!probe.ok) {
    // netstat 不可用：用 HTTP + 仓库身份探针兜底
    const http = await probeHttp()
    if (!http.ok) {
      emit({ pid: null, port: PORT, url: BASE, alive: false, ownedByRepo: false, verifiedBy: '' },
        `端口探测不可用（${probe.error}）且 HTTP 不通`)
      return 5
    }
    const identity = await probeRepoIdentity()
    if (identity !== 'repo-package') {
      emit({ pid: null, port: PORT, url: BASE, alive: true, ownedByRepo: false, verifiedBy: identity || '' },
        '端口探测不可用，且无法确认归属')
      return identity === 'vite-client' ? 2 : 5
    }
    const state = readState()
    const report = {
      pid: state?.pid ?? null,
      port: PORT,
      url: BASE,
      startedAt: state?.startedAt || '',
      alive: true,
      ownedByRepo: true,
      verifiedBy: identity,
    }
    writeState({ ...report, adopted: true, checkedAt: new Date().toISOString() })
    emit(report, '已沿用（端口探测不可用，身份探针确认）')
    return 0
  }

  if (probe.pids.length > 0) {
    const reports = probe.pids.map(describe)
    const ours = reports.find((item) => item.ownedByRepo && item.isVite)
    const identity = ours ? 'command-line' : await probeRepoIdentity()

    if (!ours && identity !== 'repo-package') {
      emit({ pid: reports[0]?.pid ?? null, port: PORT, url: BASE, alive: true, ownedByRepo: false, verifiedBy: identity || '' },
        '端口被其它进程占用，且无法确认是本仓库')
      if (!JSON_OUTPUT) console.error(JSON.stringify(reports, null, 2))
      return 2
    }

    const target = ours || reports[0]
    const http = await probeHttp()
    const report = { ...target, alive: http.ok, ownedByRepo: true, verifiedBy: identity }
    writeState({ ...report, adopted: true, checkedAt: new Date().toISOString() })
    emit(report, http.ok ? '已沿用（无需重启，源码改动由 HMR 生效）' : '端口在听但页面打不开')
    return http.ok ? 0 : 3
  }

  const pid = startDetached()
  if (!pid) return 1
  const http = await probeHttp({ waitMs: 90_000 })
  const info = http.ok ? describe(pid) : { pid, startedAt: '', ownedByRepo: true, isVite: true }
  const report = {
    pid,
    port: PORT,
    url: BASE,
    startedAt: info.startedAt || new Date().toISOString(),
    alive: http.ok,
    ownedByRepo: true,
    verifiedBy: 'command-line',
  }
  writeState({ ...report, log: LOG_FILE, checkedAt: new Date().toISOString() })
  emit(report, http.ok ? '已启动常驻预览' : `启动超时，看日志 ${LOG_FILE}`)
  return http.ok ? 0 : 1
}

async function status() {
  const probe = probePort()
  const state = readState()

  if (!probe.ok) {
    const http = await probeHttp({ waitMs: 4000 })
    emit({
      pid: state?.pid ?? null,
      port: PORT,
      url: BASE,
      startedAt: state?.startedAt || '',
      alive: http.ok,
      ownedByRepo: false,
      verifiedBy: http.ok ? 'http-only' : '',
    }, `端口探测不可用：${probe.error}`)
    return http.ok ? 0 : 5
  }

  if (probe.pids.length === 0) {
    emit({
      pid: state?.pid ?? '无',
      port: PORT,
      url: BASE,
      startedAt: state?.startedAt || '未知',
      alive: false,
      ownedByRepo: false,
      verifiedBy: '',
    }, '没有预览在跑')
    return 4
  }

  const target = describe(probe.pids[0])
  const identity = target.ownedByRepo ? 'command-line' : await probeRepoIdentity()
  const http = await probeHttp({ waitMs: 4000 })
  emit({
    ...target,
    alive: http.ok,
    ownedByRepo: Boolean(target.ownedByRepo || identity === 'repo-package'),
    verifiedBy: identity || '',
  }, http.ok ? '' : '端口在听但页面打不开')
  return http.ok ? 0 : 3
}

async function stop() {
  const probe = probePort()
  if (!probe.ok) {
    console.error(`无法探测端口 ${PORT}：${probe.error}（不执行停止，避免误杀其它进程）`)
    return 5
  }
  const pids = probe.pids.map(describe)
  const identity = pids.some((item) => item.ownedByRepo) ? 'command-line' : await probeRepoIdentity()
  const ours = pids.filter((item) => item.ownedByRepo)
  if (ours.length === 0 && identity === 'repo-package') {
    // 命令行取不到，但身份探针确认是本仓库
    ours.push(...pids)
  }
  if (ours.length === 0) {
    console.log(`端口 ${PORT} 上没有本仓库的预览进程`)
    return 0
  }
  for (const item of ours) {
    try { execFileSync('taskkill', ['/PID', String(item.pid), '/T', '/F'], { stdio: 'ignore' }) } catch { /* 已退出 */ }
    console.log(`已关闭 PID ${item.pid}`)
  }
  try { fs.unlinkSync(STATE_FILE) } catch { /* 忽略 */ }
  return 0
}

const args = process.argv.slice(2).filter((arg) => !arg.startsWith('--'))
const command = args[0] || 'ensure'
let code = 0
if (command === 'ensure') code = await ensure()
else if (command === 'status') code = await status()
else if (command === 'stop') code = await stop()
else if (command === 'restart') { code = await stop(); await sleep(1200); const next = await ensure(); code = code || next }
else {
  console.log('用法：node tools/preview/preview.mjs [ensure|status|stop|restart] [--json]')
  code = 1
}
process.exitCode = code
