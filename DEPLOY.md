# 部署指南（GitHub Pages）

## 唯一部署通道

- `main` 分支 push 触发 [.github/workflows/deploy.yml](.github/workflows/deploy.yml)，由 GitHub Pages 官方 Actions 发布。
- workflow 内构建命令：`npm run build` + `VITE_BASE=/IJX_Platform/`；本地等价命令 `npm run build:pages`。
- 站点地址：<https://honeyj619.github.io/IJX_Platform/>。
- `origin/gh-pages` 是 2026-07 的历史通道，已停用；不要向它推送，也不要把它当作线上事实源。

## 发布流程（与 Agents.md §2.2–§2.3 对齐）

1. 起预览并交用户验收：`npm run preview`（复用已有实例，打印地址 / 归属 / 启动时间）。
2. 推送前预检：`npm run deploy:preflight`（默认要求 `main` 且工作树干净；本地自测可加 `--allow-dirty`）。pwsh/管道包装下以输出末行 `PREFLIGHT_EXIT=0/1` 标记为准。
3. 用户明确批准后手动 `git commit` + `git push origin main`；不要自动提交或推送。
4. 部署完成后核对线上：`npm run deploy:verify -- --wait 120`（默认内容断言：本地 dist 字符串样本在线上 bundle 命中 ≥90%，并回归六条入口路由；`--hash` 才要求线上入口与本地 `dist/index.html` 一致）。

## CI

- [.github/workflows/verify.yml](.github/workflows/verify.yml)：push / PR 执行 `npm run check` + `npm run check:pages-base`，无需浏览器，可复现。
- `deploy.yml` 在构建前执行同一套 hermetic 校验，避免类型 / 路由 / 冒烟错误直接上线。

## 本地静态预览

- `npm run build:pages` 后执行 `npm run serve:dist`（<http://127.0.0.1:4173/IJX_Platform/>）。
- 无浏览器环境用 `npm run check:pages-base` 做产物断言 + 六条入口 + 404 回退静态验收；`-- --browser` 可追加 Chromium 深链回归。
- `public/404.html` 负责 SPA 深链回退，其跳转地址必须与 base（`/IJX_Platform/`）一致。

## 不使用

- Vercel / Netlify / Nginx / Docker 不是当前发布通道；`Dockerfile` 仅为历史遗留，未纳入 CI，改动它不会影响线上。
