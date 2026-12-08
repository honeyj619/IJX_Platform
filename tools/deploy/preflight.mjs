#!/usr/bin/env node
/**
 * 部署前预检（deploy:preflight）
 *
 * 顺序：
 *   1. 分支/工作树检查（默认要求 main 且干净，可按需放行）
 *   2. hermetic 校验（npm run check：类型/构建/路由/页面冒烟/任务窗口契约，无需浏览器）
 *   3. Pages base 构建（node tools/build/pages.mjs）
 *   4. Pages base 静态验收（node tools/prototype/verify-pages-base.mjs，可选 --browser）
 *   5. （--cleanup）按 Agents.md §11.2 清理可重建产物
 *
 * 只做本机检查：不 commit、不 push；发布仍需用户验收后手动执行（Agents.md §2.3）。
 *
 * 用法：
 *   node tools/deploy/preflight.mjs
 *   node tools/deploy/preflight.mjs --allow-dirty --browser
 *   node tools/deploy/preflight.mjs --skip-checks --skip-pages-verify
 *
 * 退出标记：无论成败，输出末行固定为 `PREFLIGHT_EXIT=0` 或 `PREFLIGHT_EXIT=1`。
 * 在 pwsh / 管道包装（如 `npm run deploy:preflight 2>&1 | Select-String …`）下，
 * stderr 重定向产物可能让进程退出码失真（输出全 PASS 却 exit 1），调用方以标记行为准。
 */
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm'
const PAGES_URL = 'https://honeyj619.github.io/IJX_Platform/'

function parseArgs(argv) {
  const options = {
    allowDirty: false,
    allowBranch: false,
    skipChecks: false,
    skipPagesVerify: false,
    browser: false,
    cleanup: false,
  }
  for (const arg of argv) {
    if (arg === '--allow-dirty') options.allowDirty = true
    else if (arg === '--allow-branch') options.allowBranch = true
    else if (arg === '--skip-checks') options.skipChecks = true
    else if (arg === '--skip-pages-verify') options.skipPagesVerify = true
    else if (arg === '--browser') options.browser = true
    else if (arg === '--cleanup') options.cleanup = true
    else throw new Error(`未知参数：${arg}`)
  }
  return options
}

function run(label, command, args) {
  console.log(`\n[preflight] ${label}`)
  const result = spawnSync(command, args, {
    cwd: repoRoot,
    stdio: 'inherit',
    // Windows 下直接 spawnSync('npm.cmd') 会报 EINVAL，需经 shell 执行
    shell: process.platform === 'win32' && command.endsWith('.cmd'),
  })
  if (result.error) throw new Error(`${label} 启动失败：${result.error.message}`)
  if (result.status !== 0) throw new Error(`${label} 失败，退出码 ${result.status}`)
}

function git(...args) {
  const result = spawnSync('git', args, { cwd: repoRoot, encoding: 'utf8' })
  if (result.status !== 0) throw new Error(`git ${args.join(' ')} 失败：${(result.stderr || '').trim()}`)
  return result.stdout.trimEnd()
}

function checkWorktree(options) {
  const branch = git('rev-parse', '--abbrev-ref', 'HEAD')
  console.log(`[preflight] 分支：${branch}`)
  if (branch !== 'main' && !options.allowBranch) {
    throw new Error(`当前分支是 ${branch}，GitHub Pages 只在 main 上部署；确需预检请加 --allow-branch`)
  }

  const status = git('status', '--porcelain')
  const changes = status ? status.split('\n').filter(Boolean) : []
  if (changes.length) {
    console.log(`[preflight] 工作树有 ${changes.length} 项未提交改动：`)
    changes.slice(0, 20).forEach((line) => console.log('  ' + line))
    if (changes.length > 20) console.log(`  …其余 ${changes.length - 20} 项省略`)
    if (!options.allowDirty) throw new Error('工作树不干净，先按 Agents.md §2.3 走审批流程；确需预检请加 --allow-dirty')
  } else {
    console.log('[preflight] 工作树干净')
  }

  try {
    const counts = git('rev-list', '--left-right', '--count', 'origin/main...HEAD').split(/\s+/).map(Number)
    const [behind, ahead] = counts
    console.log(`[preflight] 相对 origin/main：领先 ${ahead} 个提交，落后 ${behind} 个提交（本地 ref，不执行 fetch）`)
    if (behind > 0) console.warn('[preflight] 警告：落后 origin/main，推送会被拒绝，先 git pull --rebase')
    if (ahead === 0) console.warn('[preflight] 警告：没有本地新提交，部署不会产生新版本')
  } catch (error) {
    console.warn('[preflight] 警告：无法比较 origin/main（' + error.message + '）')
  }
}

function summary() {
  const head = git('log', '-1', '--format=%h %s')
  const branch = git('rev-parse', '--abbrev-ref', 'HEAD')
  let remote = ''
  try {
    remote = git('remote', 'get-url', 'origin')
  } catch {
    remote = '（未配置 origin）'
  }
  console.log([
    '',
    '[preflight] 预检通过',
    `  HEAD：${head}`,
    `  分支：${branch}`,
    `  远端：${remote}`,
    '  Pages 产物：dist/（base /IJX_Platform/）',
    `  线上地址：${PAGES_URL}`,
    '',
    '  下一步：',
    '    1) 按 Agents.md §2.2 给用户预览地址并等待验收；',
    '    2) 用户明确批准后手动 git push origin main（Actions 自动部署）；',
    '    3) 部署完成后执行 npm run deploy:verify -- --wait 120 核对线上产物与路由。',
  ].join('\n'))
  console.log('PREFLIGHT_EXIT=0')
}

try {
  const options = parseArgs(process.argv.slice(2))
  checkWorktree(options)

  if (!options.skipChecks) run('hermetic 校验（npm run check）', npmCmd, ['run', 'check'])
  run('Pages base 构建', process.execPath, ['tools/build/pages.mjs'])
  if (!options.skipPagesVerify) {
    run('Pages base 静态验收', process.execPath, [
      'tools/prototype/verify-pages-base.mjs',
      ...(options.browser ? ['--browser'] : []),
    ])
  }
  if (options.cleanup) run('清理可重建产物（npm run cleanup）', npmCmd, ['run', 'cleanup'])

  summary()
} catch (error) {
  console.error(`\n[preflight] 失败：${error.message}`)
  console.error('PREFLIGHT_EXIT=1')
  process.exitCode = 1
}
