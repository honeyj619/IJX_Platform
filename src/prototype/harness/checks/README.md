# App Harness 检查命令索引

本目录存放 App 治理域的自动化检查。主仓统一入口在 `package.json`：

| 命令 | 脚本 | 覆盖 |
| --- | --- | --- |
| `npm run check:routes` | `tools/prototype/check-route-contract.mjs` | 宿主路由、兼容路由、下载入口与 `docs/APP_ROUTES.md` 的合同一致性 |
| `npm run check:pages` | `tools/prototype/smoke-pages.mjs` | 5 个一级入口 + 14 条消息子路由冒烟（HTTP 200 / 外壳 / 构建产物 / 资源可读） |
| `npm run check:app-chain` | `tools/prototype/verify-download-chain.mjs` | `/download` 四端入口 → App / PC 的全链路浏览器回归 |
| `npm run check` | 上述 + `check:types` + `check:build` | 工程总检查（hermetic，无需浏览器） |
| `npm run check:pages-base` | `tools/prototype/verify-pages-base.mjs` | Pages base（`/IJX_Platform/`）产物断言 + 六条入口 + 404 回退 |
| `npm run check:e2e` | 多个浏览器专项 | 浏览器回归一键全跑（自动复用预览） |

运行前置：`check` / `check:routes` / `check:pages` / `check:pages-base` 无需预览；`check:app-chain` 等浏览器命令需先 `npm run preview`（BASE 默认取 `.preview-state.json`，回退 `http://127.0.0.1:5173`）。

Pages 正式 base 验收：`npm run check:pages-base`（加 `-- --browser` 跑深链），详见 `docs/APP_ROUTES.md` 末节。
