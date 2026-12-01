#!/usr/bin/env node
/**
 * 浏览器回归共享环境解析（所有 tools/prototype/verify-*.mjs 共用）
 *
 * 收敛此前散落在各个脚本里的三处硬编码：
 *   - playwright-core 绝对路径（曾固定指向 OpenClaw 安装目录）
 *   - Chrome 可执行路径（曾固定指向 Program Files）
 *   - 预览地址（曾分别写死 localhost:5173 / 127.0.0.1:5173）
 *
 * 解析顺序：
 *   playwright-core：PLAYWRIGHT_CORE → 本仓库 node_modules → OpenClaw 兜底
 *   Chrome：CHROME_PATH → 常见安装位置（Chrome 优先，Edge 兜底）
 *   BASE：显式参数 → .preview-state.json → http://127.0.0.1:5173
 *
 * 用法：
 *   import { getChromium, getChromePath, getBaseUrl } from '../harness/env.mjs'
 *   const chromium = getChromium()
 *   const BASE = getBaseUrl(process.env.APP_CHAIN_BASE)
 */
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

export const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')

const DEFAULT_BASE = 'http://127.0.0.1:5173'
const REQUIRE = createRequire(import.meta.url)
const OPENCLAW_PLAYWRIGHT = 'D:/NodeJs/node_global/node_modules/openclaw/node_modules/playwright-core'

const CHROME_CANDIDATES = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  path.join(process.env.LOCALAPPDATA || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
]

function exists(target) {
  try {
    fs.statSync(target)
    return true
  } catch {
    return false
  }
}

/** 解析 playwright-core 安装位置（目录或入口文件均可直接 require） */
export function resolvePlaywrightPath() {
  const explicit = (process.env.PLAYWRIGHT_CORE || '').trim()
  if (explicit) {
    if (!exists(explicit)) throw new Error(`PLAYWRIGHT_CORE 指向的路径不存在：${explicit}`)
    return explicit
  }
  try {
    return REQUIRE.resolve('playwright-core')
  } catch {
    // 本仓库未安装时走 OpenClaw 兜底（保留旧机器的可用性）
  }
  if (exists(OPENCLAW_PLAYWRIGHT)) return OPENCLAW_PLAYWRIGHT
  throw new Error(
    '找不到 playwright-core。请在仓库内执行 npm install（playwright-core 已在 devDependencies），' +
      '或用 PLAYWRIGHT_CORE 指向可用的 playwright-core。'
  )
}

/** 返回 playwright 的 chromium 对象（与旧脚本的 const { chromium } 等价） */
export function getChromium() {
  const modulePath = resolvePlaywrightPath()
  const loaded = REQUIRE(modulePath)
  const chromium = loaded.chromium || (loaded.default && loaded.default.chromium)
  if (!chromium) throw new Error(`playwright-core 未导出 chromium：${modulePath}`)
  return chromium
}

/** 本机 Chrome/Edge 可执行文件；CHROME_PATH 优先 */
export function getChromePath() {
  const explicit = (process.env.CHROME_PATH || '').trim()
  if (explicit) {
    if (!exists(explicit)) throw new Error(`CHROME_PATH 指向的可执行文件不存在：${explicit}`)
    return explicit
  }
  const found = CHROME_CANDIDATES.find(exists)
  if (found) return found
  throw new Error('找不到 Chrome/Edge。请安装 Chrome，或用 CHROME_PATH 指定浏览器可执行文件。')
}

/** 读取预览状态文件；不存在或损坏时返回 null */
export function readPreviewState() {
  const statePath = path.join(repoRoot, '.preview-state.json')
  try {
    return JSON.parse(fs.readFileSync(statePath, 'utf8'))
  } catch {
    return null
  }
}

/**
 * 预览地址：显式参数 → 状态文件 → 默认端口。
 * 允许带或不带末尾斜杠，这里统一去掉。
 */
export function getBaseUrl(explicit, fallback = DEFAULT_BASE) {
  const fromEnv = explicit && explicit.trim() ? explicit.trim() : ''
  const base = (fromEnv || readPreviewState()?.url || fallback).replace(/\/+$/, '')
  if (!/^https?:\/\//.test(base)) throw new Error(`无效的预览地址：${base}`)
  return base
}
