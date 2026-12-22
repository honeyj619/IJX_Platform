# 当前任务

## 2026-12-22 全局搜索发布验收

- 目标与范围：核验门户、消息搜索进入全局搜索及工作台关键词联动。涉及 router/index.ts、views/{Home,Workspace,GlobalSearch,message/Search}.vue、data/tiles.js 和根目录 docs/APP_ROUTES.md。
- 基线：沿用导航栏搜索框规范和现有消息搜索交互。核验 360、375、480px 下的入口、分类、结果、空状态及返回。不改登录、底部导航或后端接口。

## 2026-12-18 应用提醒模板扩展

- noticeTemplates 增加审批结果、待办和未读邮件汇总。日程与会议接受、拒绝回执归入 T05，保留原详情入口。核验 App 三档宽度、字段、跳转提示及日程详情。T09 本轮仅在 PC 如意助手接入。

## 2026-12-17：移动端进入 App 默认落在第一个 tab「消息」

- **目标**：移动端进入（iOS、安卓）默认进入第一个 tab「消息」，不再先落到门户。
- **范围**：`src/constants/appRoutes.ts`（`appPrototypeHomeWithPlatform` 更名 `appPrototypeEntryWithPlatform`，返回 `/app/prototype/message?platform=...`）；`src/pages/Download.tsx` iOS/安卓按钮；`src/App.tsx` `/app`、`/app/home`、未登记 `/app/*` 兼容重定向统一指向 `APP_PROTOTYPE_MESSAGE`；`docs/APP_ROUTES.md` 升 v2.2（§1/§2/§3/§4 同步）；`tools/prototype/check-route-contract.mjs` 与 `tools/prototype/verify-download-chain.mjs` 断言同步（新增 2B「落地 tab 为消息且激活」）。
- **不变量**：门户规范 URL `/app/prototype/` 不变（仍是第二个 tab）；五个一级路由、TabBar 顺序与图标不变；`platform` 参数仅表示演示平台上下文。
- **非目标**：不改消息页内容、TabBar 组件与 Vue 内部路由表。
- **验证**：`npm run build` / `tsc` 通过；`npm run check:routes`、`npm run check:app-chain` 全过；浏览器实测 iOS/安卓下载按钮与 `/app` 直达均落在 `/app/prototype/message` 且消息 tab 激活。

## 2026-12-17 邀请卡片操作核对

- NoticeFeed 和 noticeTemplates 统一邀请响应提示、详情及其他模板操作。Schedule 按提醒展示事项详情，meetingStore 补充受邀日程。核对三档宽度、提示不跳转、详情返回、开始提醒和摘要。

## 2026-12-17 六类消息应用与邀请回复

- 消息、应用目录与搜索共用流程审批、日程与会议、考勤、邮件、i吉祥通知、员工服务六个入口；保留原工单、聊天和旧通知链接。普通日程、会议分别增加接受与拒绝结果。
- 按 MESSAGE_DESIGN 和消息结构基线核对 360/375/480px 入口、内容、跳转和未读。影响 Message、AppNotice、Contacts、Search、IM 列表筛选、共享数据、PC 消息与全局搜索及通知说明。不变更实际审批或参会操作。

## 2026-12-17 日程与会议通知合并

- 在日程会话统一展示日程及会议的邀请、变更、取消、开始提醒和明日摘要。复用现有消息结构、头像和卡片规范，不在消息内执行业务。
- 涉及共享通知数据、NoticeFeed、Home、AppNotice、Schedule、路由说明、需求模式与更新记录。验证三档宽度、旧会议地址、内容及目标跳转，保留其他应用和平台推送。

## 2026-12-16 应用提醒分会话

- 在上一轮消息文件和 Schedule.vue、APP_ROUTES.md 中按提醒来源拆分会话。保留原通知和已读机制，应用头像与卡片靠左，按消息结构和 MESSAGE_DESIGN 验收。
- 检查 360/375/480px 的入口、头像、置底与跳转。日程和会议定位到日程页，其他操作只提示，不写入业务状态，不新增独立应用页面。

## 2026-12-15 消息设计稿复核

- 用户交付六张切图和三张页面稿。按 spec-im-list-more、spec-im-chat、spec-im-settings 调整 Message、Chat、SessionInfo、ImAvatar、ImBubble、ImComposer、消息样式及对应规范和更新记录。保留导航顺序、数据、路由、计数与消息操作。
- 验收 360/375/480px 的菜单开关及跳转、筛选、单群头像、收发气泡、输入扩展和设置切换。375px 对应原稿二倍图，排除系统栏。
- 推断仅用于演示：长姓名取末两字，群成员按现有顺序最多九人，1 人单格、2–4 人两列、5–9 人三列，缺行居中。单聊显示数字，其余普通会话未读用点。没有人员照片时不虚构头像或修改成员。额外入口放在列表尾部及输入更多面板。
- 复核结果（2026-12-15）：九个文件与附件哈希一致。360px 对照列表及更多、对话、设置，菜单完整，文字截断，头像与气泡分列，分组开关无重叠。375px 实测菜单 (239,50) 128×132，首头像 (16,80) 45×45，行距 72，气泡 x=68 最大宽 243，输入栏 50，资料区 80，设置行 60，开关 44×26。360/375/480px 已验证筛选、我的群聊跳转、输入扩展、发送、设置切换和无横向溢出。
- 差异：保留 44px 触控区，375px 输入框宽 237（稿 247），搜索中心比稿偏左 12。时间和状态保留在气泡下方。服务、待办、审批暂用本地线稿，人员和列表顺序沿用演示数据。build、check（23/23）、check:app-chain（21/21）、git diff --check 均退出 0。

## 2026-12-15：App 一级导航顺序与门户命名调整

- **目标**：底部五个一级 Tab 固定调整为“消息、门户、日程、工作台、我的”；原“首页”Tab 改名“门户”。
- **范围**：同步 `TabBar.vue`、App 页面标题映射、Vue 一级路由声明顺序、App 路径与 UI 规范、App Harness 长期产品基线、下载链路与页面冒烟清单；Tab 图标作为装饰图片使用空替代文本，避免与可见标签组成重复的可访问名称。
- **路由不变量**：消息仍为 `/message`，门户仍为 `/`；宿主规范 URL 分别保持 `/app/prototype/message` 与 `/app/prototype/`，不迁移旧地址、不改变下载页默认落点。
- **验收标准**：360/375/480px 下五栏顺序与文案一致；点击每一栏后 URL、激活图标和 `aria-current` 唯一对应；消息二级页继续隐藏底栏；旧兼容路由不变。
- **非目标**：不改五个一级页面的内容、图标素材、业务状态或消息读写逻辑。
- **验证**：`npm.cmd run build` 与 `npm.cmd run check` 全通过（类型、构建、路由、23/23 页面冒烟、任务窗口合同）；`npm.cmd run check:app-chain` 21/21 通过，含导航固定顺序与历史兼容路由；浏览器在 360/375/480px 逐项点击五栏，顺序、等宽布局、URL、唯一 `aria-current`、图标加载、无横向溢出及消息二级页隐藏底栏全部通过，零 pageerror。

## 2026-12-15：消息首页顶部背景原图补充

- **目标**：将用户交付的 `pic_performance_bg@2x.png` 用作 `/message` 导航栏与筛选栏共享背景，替换此前待原图补充的顶部渐变位。
- **参考基线**：用户原始切图 750×232（@2x）；该图只作为背景素材证据，不用于推断消息业务、头像或会话行规则。
- **范围**：新增 `src/prototype/assets/message/pic-performance-bg@2x.png`，调整 `Message.vue` 顶部结构和 `styles/im.css` 透明叠层；同步 `REFERENCE_BASELINES.md`、`DESIGN_SYSTEM.md` 与原型更新记录。
- **验收标准**：360/375/480px 下背景完整覆盖导航栏与筛选栏，无重复拉伸、空白缝、文字遮挡或横向溢出；搜索、新建及三个筛选行为不变。
- **非目标**：不修改消息业务逻辑、会话数据、未读规则、头像拼接和二级页；不使用 CSS 重绘渐变或圆环。
- **验证**：原图与仓库素材 SHA-256 一致；`npm.cmd run build` 通过；浏览器在 360/375/480px 实测背景自然尺寸 750×232、`object-fit: cover`、顶部两层透明、无横向溢出、全部操作按钮点击区 ≥44px，筛选点击通过且零 pageerror；`npm.cmd run check:pages` 23/23 路由通过。

状态：2026-12-04 批次（详情骨架重构 / 搜索系统应用收敛 / 品牌标识 / 卡片上架即展示 / App 应用通知页）已合并推送 `main`，待验收；harness 整改批次 A/B/C/D 已实施并上线（2026-12-03）；App 侧最近三次交付均已上线并在主仓（通讯录入口整改 11-17 / 消息对话统一置底 11-24 / 日程参与者选择器 11-24）。

## 2026-12-03：i吉祥 品牌标识统一（App 侧）

- **背景**：消息列表的「i吉祥」应用会话此前用 `ImAvatar` 的文字头像（`吉` 字 + 品牌色底），与产品实际 App 图标不一致。本轮统一为品牌 LOGO。
- **范围（App 侧）**：`Message.vue` 会话行头像改为 `<ImAvatar :src="IJX_APP_AVATAR" color="#fff" framed>`；`ImAvatar.vue` 新增 `framed` 属性（默认 `false`，不改变既有调用方）；`styles/im.css` 新增 `.im-avatar--framed`（内阴影描边，不占布局）。
- **不变量**：Logo 唯一来源 `src/assets/ijx-app-icon.png`（384×384 紧裁方形版，透明底）→ `src/data/appNotices.ts` 的 `IJX_APP_AVATAR`；`IJX_APP_ICON='吉'` 降级为图片加载失败的兜底字符。原 108px `ijx-logo.jpg` 已删除（128px 展示会放大发虚）。
- **同步落点（B1/B2/B4/B6）**：`Login.tsx` 两处 56px、`Download.tsx` 128px、`MobileDevicePrompt.tsx` 手绘 SVG（手机轮廓 + `吉` 字）全部改为品牌素材；`index.html` title `honey's IJX` → `i吉祥`。
- **本轮明确不改（2026-12-03 用户确认「四都暂时不改」，已记入 `UI_DESIGN_GUIDELINES.md` §2.1 已知遗留）**：①`public/favicon.svg` 画的是「劼」字，且 `index.html` 引用的 `favicon-32.png` / `favicon-16.png` 在 `public/` 中不存在，两条 `<link>` 实际无效；②`/login` 为 web/client 共用页，门户登录仍显示品牌位（要拆须连带改 `SOURCE_COPY` 文案）；③后台 `/admin` 标签页标题随全局变为「i吉祥」；④单色版 `1024-黑白.png` 未入库（深色模式/水印场景）。
- **非目标**：门户（`/pc_web`）与后台页面框架内的标识不套用此标识；`<24px` 的小标记（任务窗口标题栏 `吉` 字方块）保持文字方块，不贴图。
- **影响文件**：`src/prototype/views/Message.vue`、`src/prototype/components/im/ImAvatar.vue`、`src/prototype/styles/im.css`、`src/data/appNotices.ts`、`src/assets/ijx-app-icon.png`（新增）、`src/pages/Login.tsx`、`src/pages/Download.tsx`、`src/components/MobileDevicePrompt.tsx`、`src/components/auth/ClientSignedOut.tsx`、`src/pages/Home.tsx`、`index.html`。
- **验证**：`npm run check` 全通过（含 `check:pages` 22/22、路由契约、任务窗口契约、需求条目 76 条 ALL OK）；浏览器实测 7 个落点均为 `naturalWidth 384`、无 pageerror（login 54px / login-invalid 54px / download 126px / 未登录页 62px / PC 消息 48px / App 消息 46px / 手机提示页 240×160）。
- 规范同步：`docs/UI_DESIGN_GUIDELINES.md` §2.1「品牌标识」、`harness/docs/DESIGN_SYSTEM.md` §13、根 `Agents.md` §4。

## 2026-11-25：工作路径统一（治理层变更，非页面改动）

- 唯一工作路径统一为 `D:\WorkBuddy_Workspace\IJX_Platform`；旧 Codex 副本（`D:\Codex\...\work\push\IJX_Platform`，停在 `ebad9c5`）与 `C:\Users\jjie6\Documents\new ijx()`（方案收件箱，无源码）均改为只读。
- 根 `Agents.md` §2.1/§2.2 已同步为「唯一工作路径 + 并行用分支/worktree」。
- 本文件此前「Git 状态：未提交」的记录已过期，见文末。
- App 子应用本轮无代码改动。

## 通讯录入口整改（2026-11-17）——已合并发布

- **背景**：5fe3528 误将 App 通讯录升级为一级入口（产品决策为 PC Client 专属）；0c77cb0 PC Client 实现保留。整改在源码上直接回滚，不改写历史。
- **App 端**：撤掉底部导航"通讯录"Tab 与 /contacts 一级路由域；恢复五入口基线；消息模块通讯录入口恢复 /message/contacts 二级页；删除仅服务一级入口的页面/组件/图标/组织树 mock。
- **保留修复**：setContactNote 同步写 contact.note（既有备注刷新丢失 bug，消息模块详情页受益，与一级入口无关）。
- **PC Client**：/pc_client/contacts 一级导航保留；"发起群聊"取消单聊桥接伪实现，改为"群聊创建功能暂未开放"诚实提示（消息模块无真实群聊创建模型可复用）。
- **非目标**：不动如意模块；不 reset/rebase；不推送远端（等 Codex 验收）。


状态：已完成待复核 —— 帮助与反馈五端闭环（2026-11-14）+ 视觉修正与需求模式入口改造（2026-11-15）

## 视觉修正与需求模式入口（2026-11-15，轻量/中等验证）

1. **ClientWindowBar 底色**：初版误用不存在的 token `--ui-surface-panel`/`--ui-hover`（解析为透明）→ 面板与标题栏无底色与页面文字重叠。修正：面板用 `--ui-surface-card`，hover 用 `--ui-surface-selected`。标题栏本身保持完全透明（用户确认效果）。
2. **标题栏布局回归**（事故+修复，教训记录）：①删除左上角「i吉祥」标题（appTitle prop 移除，左区空占位）；②标题栏从白卡内移到白卡外层以求全页面透明统一，但新外层容器丢失 `flex-1` 导致白卡按内容收缩（各页面宽度 626~1021px 不等）——发现后补 `flex-1` 并移除 `calc(100% - 36px)` 硬编码，6 路由实测白卡统一 right:1432/w:1248。**教训：调整 Layout flex 结构时必须逐路由量化 shell 尺寸**。
3. **需求模式入口**（RequirementMode.tsx）：固定右上改为可拖动。2026-11-15 初版整条工具条可拖（Pointer 事件、4px 阈值、拖后抑制 click）；**2026-11-20 线上复现确定性点击回归**——外层 pointerdown 立即 `setPointerCapture`，把「需求模式」「新增」按钮的 pointerup/click 重定向到外层 div，按钮点击失效。P0 修复：改为**独立拖拽手柄**（`aria-label="拖动需求模式入口"`），pointer capture 只落手柄自身，业务按钮保持标准事件链；位置仍存 localStorage `ijx-requirement-entry-pos-v1`（刷新保持、resize 夹紧）；失焦 1s 后 opacity-30、悬停/拖动恢复。权限表达收敛为 `canViewRequirements`（支持路由）+ `canMaintainRequirements`（DEV 且回环地址），生产只读。专项浏览器回归：`npm run check:req-mode`（真实 pointer/touch/keyboard，生产 preview + dev 双阶段，23 项全通过）。

验证：tsc 通过；浏览器实测（标题栏 6 路由 bg=rgba(0,0,0,0)、需求模式拖动/透明/持久化）；截图 `.fix-panel-bg.png`→`.fix-bar-v4.png`、`.fix-req-drag.png`。**未跑全量 npm run check**（本轮仅 React 侧样式/交互调整，未动路由与构建结构）。

## 任务边界（2026-11-14 五端闭环）

- 目标：用户问题 → 如意助手自助排查 → 携带页面/终端环境提交 → 后台受理 → IM 沟通 → 状态更新 → 用户查看结果。
- 五端：PC 客户端（ClientWindowBar 标题栏+统一面板+用户菜单备份入口）、PC Web（悬浮栏弹窗+折叠持久化）、App（/profile/feedback 列表+详情页+最近业务页采集）、如意助手（两步流程：先排查后草稿）、Admin（终端列+会话操作）。
- 数据层 v2：`ijx-feedback-records-v2`（v1 自动迁移，编号/时间线保留）、clientKind 枚举（PC_CLIENT/PC_WEB/APP）、source 六渠道、白名单参数脱敏（platform/tab/view/section）、clientRequestId 幂等、bindFeedbackConversation 会话绑定。
- 会话层：`src/data/feedbackConversations.ts`（稳定 ID fb-conv-{feedbackId}、首条系统消息、受理/解决自动追加、PC 消息页 FeedbackConversationView + App Message.vue 共享读取）。
- 非目标：真实后端/附件上传/窗口控制/生产 IM/工单分派 SLA。

## 验证结果（2026-11-14）

- `npm run check`：types + build + routes + pages（21/21）全部通过。
- 定向断言 14/14 PASS：v1→v2 迁移（编号/时间线/状态归一/clientKind 枚举化）、脱敏（token/手机号/邮箱剔除、白名单保留、hash 剔除）、幂等、会话（稳定 ID/标题格式/首条系统消息/受理追加/绑定回写）。脚本 `工作区/.verify-feedback-core.cjs`。
- 五端浏览器回归 18/18 PASS 零 pageerror（统一 BrowserContext）：标题栏面板+日历页采集+提交、Web 弹窗不跳转+折叠持久化、App 默认关联 /schedule+详情页时间线、如意两步流程（VPN 无反馈词→排查→仍要反馈→草稿→提交）、Admin 列表终端列+联系用户建会话自动受理+解决+PC/App 消息页会话同步。脚本 `工作区/.verify-feedback-5ends.cjs`。
- 375/480px 无横向溢出；深色模式标题栏帮助入口可读。
- 截图：`.fb5-app-360.png`、`.fb5-app-detail-360.png`、`.fb5-admin.png`、`.fb5-dark-1440.png`（工作区根）。

## 已知待处理项

- 反馈/会话均为演示层（localStorage），未接后端
- Feedback.vue / FeedbackDetail.vue 无参考图基线，按 DESIGN_SYSTEM token 实现，待产品确认
- App 消息页反馈会话点击进「反馈详情」而非 IM 聊天界面（聊天视图未深度集成 zustand store，列表+详情互跳已闭环）
- 如意助手 mock 回复与两步流程并存（排查卡为独立 UI，不替代助手消息）

## 2026-12-02 / 12-03：harness 规范排查与整改（跨治理域）

- **范围**：全仓五个治理域（PC 客户端 / 如意空间、管理后台、Vue App 子应用、跨端入口、统一登录），口径为「文档规则 + 可执行门禁」。
- **批次 A（P0 交互缺陷）**：PC 消息页成果「预览」改会话内弹框（不再跳工作台，深度创作仍进工作台）；反馈会话消息流置底原则（打开/切换置底、上翻不拉底、自己发送强制置底）；App `Feedback.vue`/`FeedbackDetail.vue` 修复 20 处失效 design token（`--t1`→`--t1-size`、`--color-functional-*`→`--color-danger/success`）。
- **批次 B（后台规范）**：主色三档全量对齐 `docs/ADMIN_UI_GUIDELINES.md`（`#2f75b5`→`#337AB7` 189 处、`#28669f`→`#5695C4` 30 处、`#2f7fbd`→`#337AB7` 1 处，全仓残留 0）；4 个高频页接 `AdminPagination`（PC 工作台卡片、帮助与反馈、应用管理、设备管理，`pageSize=10`）；筛选区统一改「草稿值 + 查询 + 重置 + 页码复位」。设备管理分页后「全选」仅作用当前页。
- **批次 C（门禁）**：`eslint.config.js` 补 ignores（`node_modules`/`dist`/`coverage`/`.vite-react-cache`/`.wip-codex-*`/`.trae-html-share-packages`/`src/prototype/harness`）；清理 `no-unused-vars` 134、`no-irregular-whitespace` 46（全角空格改 `\u3000` 转义，保真 UI 排版）、`no-case-declarations` 11；`npx eslint .` 由 195 error 降到 **0 error / 24 warning**（`react-hooks/exhaustive-deps` 13 条涉及行为，保留另排）；`.github/workflows/verify.yml` 在 `npm run check` 前插入 `npm run lint`。
- **批次 D（登记与台账）**：`docs/ADMIN_ROUTES.md` 补齐菜单层级与代码 `menu/subMenu` 映射，新增「占位菜单（未开放）」清单（10 项）；删除 `Admin.tsx` 中 `activeMenu === 'security'` / `'version'` 两段不可达分支；修正 `harness/docs/PRODUCT.md`、`Agents.md`、`docs/APP_UI_GUIDELINES.md` 指向不存在文档的引用；`README.md` 技术栈 React 19→18 并补 Vue 子应用说明。
- **验证**：`npx tsc -b --noEmit` 通过；`npm run build` 通过；`npx eslint .` 0 error；4 个后台页浏览器实测（15 条数据翻页 10/5、筛选后回第 1 页、空态隐藏分页、1280/1024 无页面级横向溢出）。
- **提交状态**：本批已于 2026-12-03 合并推送到 `main`；工作台卡片审批流改造仍在进行，未纳入本批。

## Git 状态（2026-12-03 更新）

- 2026-12-02/12-03 的 harness 整改批次（门禁 / 后台规范 / 搜索日程筛选 / 客户端 P0 / lint 清理）已于 2026-12-03 合并推送到 `main`。
- 工作台卡片审批流改造（`pcWorkbenchCards` / `PcWorkbenchAdmin` / `Personal_Enterprise`）仍在进行，未纳入本批。
- 本文件中 2026-11-14/11-15/11-17 各节记载的「未提交/等确认」均已合并推送，保留作历史记录。

## 2026-12-03：PC 工作台卡片申请审批（三批联动）

- **口径**：后台不新增入口与 Tab，客户端申请以列表一行存在；列表合并状态列为双行（上架状态 + 审批状态），只新增「申请/编辑人」「审批人」两列；通过后 `enabled=true` + `defaultVisible=false`，只进客户端「编辑布局 → 添加卡片」；驳回原因必填且客户端可见；停用不留原因、只返状态，停用后门户直接移除；后台「新增卡片」不走审批直接生效。
- **第 1 批 数据层 + 管理后台**：`src/data/pcWorkbenchCards.ts` 新增 `CardApprovalStatus/CardApprovalSource/CardApprovalFields`，两种卡片类型改为交叉类型；`normalizeCard` 只补缺失值不覆盖审批结论，`persist()` 写回前同样 normalize；新增 `submitCardRequest / approvePcCard / rejectPcCard / resubmitPcCard / setPcCardEnabled / getMyCardRequests` 与 `CARD_LISTING_LABEL / CARD_APPROVAL_LABEL / getCardListingState / getMyRequestState`。后台 `PcWorkbenchAdmin.tsx` 改 9 列（合计 1316px、`min-w-[1320px]`、操作列 `sticky right-0` + 投影）、筛选区两行（新增上架状态/审批状态）、待审批置顶并显示待审批计数、行内启用/停用/通过/驳回/配置/删除（不可用项保留禁用位 + `title`）、新增通过/驳回/停用三个 `max-w-md` 确认弹框、编辑弹框补只读「申请信息」区块且启用状态改只读。
- **第 2 批 客户端**：`Personal_Enterprise.tsx` 接入 `submitCardRequest`（申请人 = `MAIN_USER_NAME`）与同标题去重提示；新增 `cardRequests` 申请记录弹框（四态徽标、驳回原因、撤回/重新提交）；申请表单补脏数据保护（关闭/取消/Esc → 放弃填写 / 继续编辑）；撤回与重新提交各补二次确认；展示门禁改为 `(approved|none) && enabled && canUserAccessCard`，停用卡自动从门户与添加面板移除。**修复 link 卡身份冲突**：`CardConfig` 增 `prefKey`（组件卡=componentKey、link 卡=目录 id），偏好只落 `{id,visible,order}` 三元组，`toggleCard`/`handleLayoutDrop` 与门户 `key`/`data-portal-card-id` 全部改用 `prefKey`——原实现整对象写入且 link 卡 id 恒为 `'link'`，多张 link 卡勾选与排序会互相串号；`orderedAppLayout` 白名单补 `id === 'link'`，这是「通过后能进添加面板」的前提。本区域 2 处 `pink-700` 改 `theme-600/700`。
- **第 3 批 文档与锚点**：需求模式新增 `pc-card-approval`（应用管理 · PC工作台，锚点→后台表格外层容器）与 `client-card-request`（个人门户 · 卡片申请，锚点→申请记录弹框根节点）；`docs/ADMIN_UI_GUIDELINES.md` 升 v1.2，新增 §6.4「合并状态列与审批徽标」并补验证清单两条。
- **实施阶段对方案的 2 处修订**：①「默认展示」列 90→100px 且表头/徽标加 `whitespace-nowrap`（90px 会把徽标折成两行破坏行高）；②行内停用/启用不再按 `kind` 限制（否则配置弹框改只读后组件卡片永久无法停用，属能力回退），删除仍仅限 link 卡。
- **验证**：`tsc` / `eslint`（0 error）/ `npm run build` 通过；后台 1440/1280/1024 无整页横向溢出、操作列贴右、编辑已通过卡片保存后审批字段不丢；闭环实测「客户端提交 → 后台待审批 → 通过 → 添加面板勾选 → 门户出现 → 后台停用 → 门户移除 + 我的申请显示已停用」全部通过；需求锚点 76=76 双向差集为空，`scan-orders` ALL OK。

## 2026-12-03 补充：卡片编辑弹框字段统一

- **问题**：后台「PC 工作台」的「新增卡片」与「配置卡片」虽共用一个弹框组件，但字段集合、栅格占位、必填标记与占位文案都散落在 `draft.kind === 'component' / 'link'` 条件判断里：组件卡多一枚「组件模板（只读）」、标题被挤成半栏，图标/主地址/详情地址无星号且占位不同，导致两个入口看起来是两套表单，后续加字段必然只改一处。
- **改动**：抽出模块级 `CARD_FIELDS` 字段清单（`key / label / requiredFor / emptyMessage / placeholder / hint`）作为唯一事实来源；弹框按清单渲染，`saveDraft` 的必填校验也读同一份清单；首行统一为「卡片类型（只读）+ 卡片标题」，入口配置按 `ADDRESS_FIELD_KEYS` 循环渲染。类型差异只体现在清单内的 `requiredFor` 与 `hint`（内置组件卡片的图标与地址由模板兜底，故不对该类型必填）。
- **验证**：`tsc` / `eslint`（0 error）/ `npm run build` 通过；浏览器实测「新增」与「配置（内置组件卡）」字段标签序列完全一致（卡片标题/描述/图标/主地址/详情地址/默认展示/排序，顺序与栅格相同）；组件卡片不传图标仍可保存（回归通过）；后台审批流回归（通过/驳回/停用/编辑保留审批字段/操作列贴右）全部通过，零 pageerror。规范侧在 `docs/ADMIN_UI_GUIDELINES.md` v1.2 §7 补「新增与配置必须复用同一弹框与同一份字段清单」。

## 2026-12-03 补充：审批通过后推送「i吉祥」应用消息

- **诉求**：审批通过除更新卡片状态外，还要在客户端「消息」里向申请人推送一条应用消息；推送规则直接写入需求模式。
- **数据层**：新增共享模块 `src/data/appNotices.ts`（`ijx-app-notices-v1` + `ijx-app-notices-change` 事件），与 `feedbackConversations` 同一套「localStorage + 自定义事件」跨端共享模式；应用标识常量 `IJX_APP_ID/app-ijx`、`IJX_APP_NAME/i吉祥`、`IJX_APP_ICON`、`IJX_APP_DESC` 统一导出，避免两端硬编码。API：`pushAppNotice / getAppNotices / getUnreadAppNoticeCount / markAppNoticesRead / clearAppNotices / subscribeAppNotices`。
- **触发点**：`approvePcCard` 内（数据层唯一出口）在 `persist` 后推送，文案「你申请的卡片「X」已通过审批，可在「编辑布局 → 添加卡片」中勾选使用。」；同时补 `if (!target) return`，避免对非 pending 卡片重复推送。
- **消息页**：`src/pages/Home.tsx` 新增 `appNotice` 会话类型，列表顶部固定一条「i吉祥」应用会话（负数 ID -200，与反馈会话同约定）：图标为品牌色方块 + `吉`，未读数取 `getUnreadAppNoticeCount()`，打开会话即 `markAppNoticesRead()` 清红点；右栏新增 `AppNoticePanel` 渲染通知卡片（正文 + 时间）与空态，头部说明改为应用描述、隐藏「发起会议 / 更多」。
- **踩坑**：`MessageItem` 用 `{message.unread && ...}` 渲染角标，传 `unread: 0` 会渲染出字面量 `0`，无未读必须传 `undefined`。
- **需求模式**：`pc-card-approval` 增第 8 条（推送「i吉祥」应用消息及文案），`client-card-request` 增第 7 条（消息侧未读/已读与不可回复）。锚点 76=76 双向一致，`scan-orders` ALL OK。
- **验证**：`tsc` / `eslint`（0 error）/ `npm run build` / `npm run check`（21/21）通过；浏览器实测：后台「通过」→ localStorage 写入通知 → 客户端消息页顶部出现「i吉祥」+ 未读 1 + 预览文案 → 打开后展示通知正文、未读清零，零 pageerror。

## 2026-12-03 补充：卡片「上架即展示」与审批结果全链路推送

- **口径变更（业务确认）**：不再有「默认展示 / 默认隐藏」这一层——客户端申请通过、后台上架后卡片**直接展示在个人门户**，用户可在「编辑布局」中自行隐藏或拖动排序。据此下线两处：后台配置弹框的「默认展示」字段、列表的「默认展示」列（字段与列同时移除，避免出现「改了不生效」或「恒为同一值」的表单项）。列表由 9 列收敛为 8 列（合计 1216px、`min-w-[1240px]`），空态 `colSpan` 同步为 8。
- **数据层**：`approvePcCard` 由 `defaultVisible:false` 改为 `true`；`submitCardRequest` / `resubmitPcCard` 新卡片一律 `defaultVisible:true`（保留字段仅为兼容历史用户偏好，不再作为配置项暴露）。
- **推送补全**：`rejectPcCard` 推送驳回通知（含驳回原因与「重新提交」指引）、`setPcCardEnabled` 在「已上架 → 停用」时推送停用通知（重复点停用不重复推送，仅客户端来源卡片），至此通过 / 驳回 / 停用三类结果都会落到「i吉祥」。
- **App 端接入**：新增 `src/prototype/views/message/AppNotice.vue` + 路由 `/message/app-notice`（登记 `docs/APP_ROUTES.md` 与 `tools/prototype/smoke-pages.mjs`、`check-route-contract.mjs`）；`Message.vue` 消息列表置顶「i吉祥」会话（品牌色 `color` 头像、未读数、最新文案预览），进入详情页即标记已读。与 PC 客户端共用 `src/data/appNotices.ts` 同一份数据。`ImAvatar` 新增可选 `color` 属性，应用标识不再走「按名称散列」的棕色。
- **顺带修复**：门户里应用入口卡片外层会再渲染一次标题行（`PortalCardShell`），与卡片自身的标题/描述重复，`hideOuterTitle` 追加 `link`；该卡片图标底色与标题 hover 由 `pink-700` 改为 `theme-600/700`（与品牌令牌一致）。
- **验证**：`tsc` / `eslint`（0 error）/ `npm run build` / `npm run check`（含 `check:pages` 23/23）通过；后台实测 8 列表头、配置弹框无「默认展示」、通过后 `defaultVisible=true`、三条通知文案齐全；客户端门户未手动添加即出现已通过卡片、停用卡片消失、编辑布局面板内该卡片为已勾选；App 消息列表红点 3 → 进入通知页展示 3 条 → 未读清零；1440/1280/1024 均无整页横向溢出，零 pageerror。

## 2026-12-03 补充：应用管理（PC工作台）口径一致性与 UI 规范整改

- **背景**：多轮调整后列表、新增/配置弹框、客户端表单与需求条目出现漂移；弹框版式也不符合 `docs/ADMIN_UI_GUIDELINES.md`。排查与方案见 `docs/PC_WORKBENCH_CARD_CONSISTENCY_PLAN.md`（含字段对照基准表：列表 8 列 ↔ 弹框字段清单 ↔ 需求条目三处映射，后续加字段必须同时核对）。
- **批次 1 口径统一**：①4 处旧口径文案改「上架即展示」（后台通过确认弹框、行内启用 toast、客户端申请弹框副标题、「我的申请」说明）；②需求条目经 RequirementStore 更新——`pc-card-publishing` 改写为「上架即展示、行内启停与排序」（删除「默认展示」规则），`pc-card-addresses` 明确必填矩阵（应用入口卡主/详情地址必填，组件卡模板兜底可空）；③`CardDraft` 移除 `defaultVisible` 残留（保存恒 true）；④admin 卡编辑保存刷新 `statusChangedAt/statusChangedBy`（审批字段不动），「申请/编辑人」列 admin 卡展示最近变更时间（`requestTimeText`）。
- **批次 2 UI 规范**：编辑弹框改表格式对齐（128px 浅灰标签列右对齐 + `max-w-md` 字段列，对齐版本管理基线）；筛选区补「关键词/卡片类型/可用范围/上架状态/审批状态」标签；全部控件 `h-10`→`h-9`（36px）；确认弹框 `rounded-xl`→`rounded-lg`（项目圆角基线 12px）；表头 `bg-gray-50`→`bg-[#FAFAFA]`；容器间距 `gap-5`→`gap-4`、页头内边距 16px 体系。
- **踩坑**：①`npm run dev`（vite.config.ts）不是本仓 React dev 入口，`@/` 别名解析会失败——必须用 `npm run dev:react`（vite.react.config.mjs）；②弹框只读「卡片类型」在 input value 里，`textContent` 断言取不到；③项目 Tailwind 定制 `rounded-lg`=12px（非默认 8px）。
- **验证**：`tsc` / `eslint .`（0 error / 24 既有 warning）/ `npm run build` / `npm run check`（23/23）/ `scan-orders`（76 条 ALL OK）全绿；Playwright 实测 34/34（筛选标签、36px 控件、#FAFAFA 表头、8 列、弹框 9 行 128px 标签列、link 卡 5 星/组件卡 2 星必填、必填校验、配置弹框与新增字段一致）+ 客户端 7/7（两处新文案、旧文案清除、申请表单 5 星）+ A5 编辑留痕专项 PASS；1440/1280/1024 无整页溢出，零 pageerror。
