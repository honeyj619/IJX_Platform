# IJX Platform App 端路径规范

> 版本：2.3（2026-12-22 新增全局搜索）
> 适用范围：员工端 App（Vue 子应用）及其宿主路由、下载入口与历史兼容路由
> 权威实现：`src/prototype/`（Vue 3 + Vue Router，由 `src/components/VuePrototypeHost.tsx` 挂载）

## 1. 架构与路由分工

- App 权威代码位于 `src/prototype/`，是员工端唯一事实源；`IJX_App` 独立仓库已退役为只读归档。
- Vue 子应用由 `VuePrototypeHost` 挂载在宿主路由 `/app/prototype/*` 下。
- Vue Router base = 部署 base + `/app/prototype/`（本地 `/app/prototype/`，Pages `/IJX_Platform/app/prototype/`），见 `src/prototype/router/index.ts`。
- 根 React Router（`src/App.tsx`）只负责宿主页面、下载入口和旧路由兼容；App 内部页面路由由 `src/prototype/router/index.ts` 管理。
- 宿主侧进入 App 的路径一律引用 `src/constants/appRoutes.ts` 常量（`APP_PROTOTYPE_BASE` / `APP_PROTOTYPE_HOME` / `APP_PROTOTYPE_MESSAGE` / `appPrototypeRoute` / `appPrototypeEntryWithPlatform`），不硬编码。
- 移动端进入 App（iOS、Android）统一默认落在第一个 tab「消息」：`/app`、`/app/home`、下载页 iOS/Android 按钮均指向 `/app/prototype/message`；门户规范 URL `/app/prototype/` 保持不变，仍可通过底部 Tab「门户」访问。

## 2. 规范路由（本轮 URL 保持不变，不迁移）

| 页面 | 规范 URL |
| --- | --- |
| App 统一入口 | `/app`（重定向 → `/app/prototype/message`，移动端默认进入第一个 tab「消息」） |
| 消息 | `/app/prototype/message` |
| Vue App 门户 | `/app/prototype/` |
| 全局搜索 | `/app/prototype/search`（门户及消息搜索可进入，支持关键词 `q` 和分类 `tab`） |
| 日程 | `/app/prototype/schedule` |
| 工作台 | `/app/prototype/workspace` |
| 我的 | `/app/prototype/profile` |
| 帮助与反馈 | `/app/prototype/profile/feedback` |
| 反馈详情 | `/app/prototype/profile/feedback/:feedbackId` |
| 消息搜索 | `/app/prototype/message/search` |
| 会话 | `/app/prototype/message/chat/:sessionId` |
| 会话信息 | `/app/prototype/message/info/:sessionId` |
| 会话记录 | `/app/prototype/message/history/:sessionId` |
| 通讯录 | `/app/prototype/message/contacts` |
| 联系人 | `/app/prototype/message/contact/:contactId` |
| 创建群聊 | `/app/prototype/message/group/create` |
| 群详情 | `/app/prototype/message/group/:groupId` |
| i吉祥通知 | `/app/prototype/message/app-notice` |
| 应用提醒会话 | `/app/prototype/message/app-notice?app=process`，app 可选 process（流程审批）、schedule（日程与会议）、attendance（考勤）、mail（邮件）、service（员工服务），省略时为 i吉祥通知。旧参数 meeting 归入 schedule，benefits 和 report 归入 service，data 归入 i吉祥通知 |
| 日程与会议提醒定位（摘要打开日历，其他提醒打开对应事项详情） | `/app/prototype/schedule?notice=agenda`，notice 为 agenda（摘要）、schedule-invite / schedule-accepted / schedule-declined / schedule-change / schedule-cancel / schedule-start（普通日程）或 invite / accepted / declined / change / cancel / start（会议） |
| 扫一扫 | `/app/prototype/message/scan` |
| 置顶消息 | `/app/prototype/message/pins/:sessionId` |
| 话题 | `/app/prototype/message/topic/:topicId` |
| 回执 | `/app/prototype/message/receipt/:sessionId/:msgId` |
| 服务号 | `/app/prototype/message/service/:accountId` |

消息模块为 14 条功能子页 + 1 条兜底重定向（`/message/:pathMatch(.*)*` → `/message`）；「我的」域新增帮助与反馈二级页（隐藏底部导航、提供返回）。

## 3. 下载入口

| 下载页操作 | 目标 |
| --- | --- |
| iOS 下载 | `/app/prototype/message?platform=ios`（默认进入第一个 tab「消息」） |
| Android 下载 | `/app/prototype/message?platform=android`（默认进入第一个 tab「消息」） |
| PC 客户端进入 | `/pc_client` |
| PC Web 进入 | `/pc_web` |

`platform` 仅用于平台演示上下文。没有明确平台差异时，iOS 和 Android 使用同一页面和组件。

PC 两端的规范入口仍为 `/pc_client` 与 `/pc_web`：未登录时由统一登录门禁接管——`/pc_client` 渲染客户端未登录页（点击后进入 `/login?source=client`），`/pc_web` 重定向到 `/login?source=web`；下载页按钮不直接硬编码 `/login`。登录流程与来源规则见需求模式「统一登录」条目及 `src/pages/Login.tsx`。

## 4. 历史兼容路由（只作入口，不再出现在新增功能、页面链接和文档示例中）

| 历史路由 | 兼容目标 |
| --- | --- |
| `/app` | `/app/prototype/message` |
| `/app/home` | `/app/prototype/message` |
| `/app/android/home` | `/app/prototype/message?platform=android` |
| `/app/ios/home` | `/app/prototype/message?platform=ios` |
| `/app/messages` | `/app/prototype/message` |
| `/app/messages/*` | `/app/prototype/message` |
| 其他未登记 `/app/*` | `/app/prototype/message` |

React App 原型（`/app/home`、`/app/<platform>/home`、`src/pages/app/`、`AppLayout.tsx`）已弃用，不再是规范实现。

## 5. 维护流程

新增 App 页面时，同一轮必须完成：

1. 在 `src/prototype/views/` 实现页面，并在 `src/prototype/router/index.ts` 登记路由。
2. 宿主侧如有新入口，更新 `src/constants/appRoutes.ts` 并引用。
3. 更新本文件路径清单。
4. 将新路由加入 `tools/prototype/smoke-pages.mjs` 冒烟清单。
5. 在 `src/prototype/harness/tasks/CURRENT.md` 登记任务与验证结果。

## 6. 路由检查

| 命令 | 覆盖 |
| --- | --- |
| `npm run check:routes` | 本文件与 `App.tsx` / `Download.tsx` / Vue Router 的合同一致性 |
| `npm run check:pages` | 全部规范路由冒烟 |
| `npm run check:app-chain` | `/download` 四端入口全链路浏览器回归 |

## 7. Pages base 验收

GitHub Pages basename 为 `/IJX_Platform/`。生产验收已脚本化，不再手写 `$env:VITE_BASE`：

```bash
npm run check:pages-base                 # 构建 dist + 产物断言 + 六条入口/404 回退（静态）
npm run check:pages-base -- --browser    # 追加 Chromium 深链回归（本机有 Chrome 时）
```

必须验证的六条入口与 `docs/HARNESS_MAP.md §6` 一致：`/IJX_Platform/download`、`/IJX_Platform/app/prototype/`、`/IJX_Platform/app/prototype/message`、`/IJX_Platform/pc_client`、`/IJX_Platform/pc_web`、`/IJX_Platform/admin`，且子路由刷新可恢复、无重复前缀或丢失前缀；线上版本用 `npm run deploy:verify -- --wait 120`（默认内容断言）。
