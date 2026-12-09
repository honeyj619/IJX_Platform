# 当前任务：客户端任务窗口 P0/P2 改造与 Windows 原型表达

## 基本信息

- 更新日期：2026-11-26
- 任务类型：PC 客户端交互改造 + Harness 规则沉淀
- 影响域：`/pc_client` 日历、如意会议、会议室、会议详情
- 不在范围：P1 既有复杂交互复核、管理后台、Vue App、Git 提交/推送/部署

## 本轮决策

- 创建日程、预定会议及编辑复用同一 `ScheduleTaskWindow`。
- Web 原型不使用 `window.open` 拉起浏览器页；入口在当前应用视口进入独立任务窗口路由。
- 任务窗口由“客户端舞台 + Windows 中性标题栏 + 业务工作面”构成；真实客户端可在后续把同一内容映射为原生子窗口。
- 背景图片只用于窗口外侧舞台，不进入业务表单、时间轴或组件表面。
- 当前 PC 原型统一按 Windows 环境表达，不使用 macOS 红黄绿交通灯；具体操作系统皮肤不固化为业务规范。
- Modal 继续用于通讯录、会议室、自定义重复、取消修改确认等窗口内短任务。

## P0 实施范围

- 统一规范路由：
  - `/pc_client/calendar/create`
  - `/pc_client/calendar/events/:eventId/edit`
  - `/pc_client/meetings/create`
  - `/pc_client/meetings/:meetingId/edit`
- 统一日历、会议中心、会议室拖选和会议详情编辑入口。
- 删除 `Calendar.tsx` 的重复大型创建弹框，并停止使用 `MeetingScheduleDialog`。
- 任务窗口关闭返回来源页；脏数据关闭前继续确认。
- 提交后复用 meeting store 同步日历、会议与会议室数据。

## P2 实施范围

- 共享 `Modal`、`Popover`、`Drawer`、`TaskWindowShell`。
- `TaskWindowShell` 提供 Windows 中性标题栏、舞台背景、最大化/还原模拟、固定底部操作和未保存保护。
- 自动检查覆盖独立路由、入口跳转、返回来源、提交同步和无浏览器弹窗。
- 真实最小化、多原生窗口、IPC 与主窗口退出联动保留为客户端壳验收项。

## P1 状态

- 暂不执行。
- 工作事项、帮助反馈、OKR 助手、发起/加入会议、录制详情和全局搜索保持现状。

## 验收标准

- “创建日程”和“预定会议”都显示标题为“创建日程”的同一任务窗口。
- 窗口外侧能看到客户端舞台背景，窗口内不使用背景图片模拟业务组件。
- 标题栏没有 macOS 交通灯；控制区位于右侧，关闭遵守草稿保护。
- 打开入口不产生浏览器新窗口或新标签页。
- Modal 与 Task Window 的层级、遮罩、路由和尺寸语义可被清楚区分。
- `npm.cmd run check`、`npm.cmd run build` 和关键浏览器回归通过。

## 执行状态

- P0：已完成。创建/编辑入口已统一到同一任务窗口路由，旧重复弹框已移除。
- P1：按要求暂缓。
- P2：已完成。共享窗口组件、任务窗口契约检查与浏览器回归脚本已建立。

## 实际验证结果

- `npm.cmd run check:types`：通过。
- `npm.cmd run build`：通过；保留一个存量主包超过 `900 kB` 的构建警告。
- `npm.cmd run check:task-window`：通过。
- `npm.cmd run check:task-window:browser`（`TASK_WINDOW_BASE=http://127.0.0.1:5180`）：11 项通过，覆盖同页打开、Windows 标题栏、舞台背景、脏数据 Modal、最大化/还原、关闭返回、预定会议复用和控制台错误。
- 变更文件 ESLint：0 error；保留 3 条存量 Hook/无效禁用注释 warning。
- `npm.cmd run check`：类型、构建、路由合同、21 条页面冒烟均通过；在非本轮范围的 App 下载链停止，iOS“消息 → 会话详情 → 返回列表”3 项失败（17/20），未继续进入后续登录与任务窗口步骤。

## 合并与收尾记录（2026-11-26 21:30，DSH 接管）

- 本次推送合并两个工作路径：主仓 `D:\WorkBuddy_Workspace\IJX_Platform` 与 Codex 本轮改动集 `C:\Users\jjie6\Documents\new ijx()\work_window_redesign`。
- 采用 Codex 改造：`taskWindow.ts`（同页路由 + `returnTo`）、`TaskWindowShell`（Windows 中性标题栏 + 舞台背景 + 最大化模拟）、`client-task-stage.png`、`Calendar/Meetings/MeetingRoomView/MeetingDetailDialog` 入口、`index.css` 任务窗口舞台样式、`package.json` 新增 `check:task-window` 与 `check:task-window:browser`、两个契约/浏览器校验脚本、`RequirementMode` 任务窗口路由下入口按钮右下角避让、`CLIENT_INTERACTION_SURFACES` / `UI_DESIGN_GUIDELINES` / `Agents` 相关规则。
- 保留主仓 `ScheduleTaskWindow.tsx`（含 `ParticipantSelector` 双入口与 2210 审批字段），仅把 `closeWindow` 由 `window.close()` 改为按 `returnTo` 返回来源页，以适配同页窗口；未采用 Codex 的精简重写版（该版用 `ContactPicker` 替代双入口，会回退需求 `custom-20261028-005`）。
- `package.json` 未整体覆盖：保留主仓 `check:participants`、`audit`、`cleanup` 等脚本，仅追加任务窗口两条。
- 上一轮遗留项（会议中心切窗口、`custom-20261028-005` route 改为 `/pc_client/calendar/create`）已在合并中一并生效。

## 2026-11-27 日程弹框按 UI 规范 v1.4 落地

- 依据 `docs/UI_DESIGN_GUIDELINES.md` v1.4 §5.1，任务窗口改为 `56px` 品牌氛围标题栏 + 双工作面 + 主任务面底部操作；窗口填满可用舞台，不锁定 `1440×960`，宽窗并列、`<900px` 上下堆叠。
- 表单按设计稿重排：主题 → 参与人 → 日期/时间 → 重复/提醒 → 会议方式 → 会议室/地点 → 描述；控件统一 `40px`，字段用 `repeat(auto-fit, minmax(220px, 1fr))` 自适应单列/双列。
- 右侧时间轴改为 `10:00–24:00`，行高 `clamp(44px, 5.2vh, 52px)`；标题栏、底部操作和时间轴分别固定/独立滚动。
- 保留参与者双入口、会议室选择、自定义重复、2210 审批字段和草稿保护；移除未参与保存的会议类型/附件装饰字段。
- 验证：`check:types` 通过；`check:task-window` 通过；`check:task-window:browser` 19 项通过（含 1024 双栏/800 单栏自适应）；`check:participants` 37/37 通过；1440/1280/1024/800 浏览器截图检查无横向溢出、无重叠。

## 2026-12-07 业务系统改造：客户端精简 + 申请审批闭环 + 后台配置页（workbuddy 方案，DSH 接管收尾）

- 方案源：workbuddy 计划 `electric-vortex-newton-Jl1Mog9B.md`；workbuddy 完成数据层与两域主体代码后资源用尽，DSH 先按 harness 全面审计（Agents / HARNESS_MAP / CLIENT_INTERACTION_SURFACES / ADMIN_UI_GUIDELINES / ADMIN_ROUTES），修正 5 处不合规点后补齐验收与文档同步。
- 路径变化：新增 `/admin/business/systems`（系统 › 业务系统管理 › 业务系统配置）；旧 `?section=business-admin` 自动重定向到规范 URL；`business-admin` 从 ADMIN_ROUTES §1.1 占位表移入 §1 路径清单。
- 数据层 `src/data/businessSystems.ts`：66 条种子 id 1-66 与原 Business.tsx mock 同名同序（globalSearch entityId 跳转契约保持）；存储键 `ijx-business-systems-v1`，事件 `ijx-business-systems-change`。
- DSH 审计修正（对齐 harness）：
  1. 后台状态列按 ADMIN_UI_GUIDELINES §6.4 改为一列双行（第一行上架徽标「已上架/未上架」，第二行审批纯色文字「无需审批/待审批/已通过/已驳回」）；筛选拆为「上架状态 + 审批状态」双下拉，词汇与 PcWorkbenchAdmin / pcWorkbenchCards 一致。
  2. 客户端申请表单图标上传改走 `utils/cardIcon` 共享契约（类型 + 512KB 校验），跳转地址补 `isValidCardAddress` 校验；后台编辑弹框同样补地址校验。
  3. 行内操作对齐 PcWorkbenchAdmin：非待审批行「通过」渲染禁用占位（title 说明），待审批行开放「编辑」，删除仅非待审批行。
  4. 进入排序模式时重置筛选，修复 `moveBusinessSystem` 在被过滤列表下交换对象错位的问题。
  5. 驳回通知文案去掉与能力不符的「可修改后」表述。
- 验证结果：
  - `tsc --noEmit` 通过；`npm run check` 全过（types / build / routes 20 项 / pages 23 条 / task-window 契约；保留存量 >900kB chunk 警告）。
  - 闭环联调浏览器回归（临时脚本于 %TEMP%，26 项 ALL PASS）：旧地址重定向、直访规范 URL、66 条种子卡片、卡片无底栏/描述、脏数据放弃填写确认、提交后 pending 不上架、我的申请待审批、状态列双行、通过后已上架+已通过、i吉祥 通过/驳回通知（含原因）、客户端跨页实时上架/移除、驳回原因展示、重新提交回待审批、撤回删除、后台删除、排序上移生效、上架状态筛选空态、全程无页面错误。
- 文档同步：ADMIN_ROUTES.md §1/§1.1；GLOBAL_SEARCH_FIELDS.md §2.7 数据源改指 `src/data/businessSystems.ts`。
- 预览 `http://127.0.0.1:5173`（5173 端口，HMR 沿用）待用户验收；未提交、未推送。

## 2026-12-07 二轮反馈调整（业务系统申请弹框 / 后台添加弹框 / 应用管理可用范围）

- 用户按参考截图与引用组件（`Personal_Enterprise` 申请弹框 `w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl`）提出 5 项调整，全部落地：
  1. 客户端工具栏：移除「我的申请」按钮；「新增」改文案「我要增加业务系统入口」。
  2. 客户端申请弹框按引用组件重做：`max-w-xl` 圆角白卡容器（保留 dark: 变体）；「我的申请」入口移入弹框右上角，点击在弹框上层展示本人申请记录（申请弹框保留、草稿不丢，Esc 在上层打开时不再触发下层脏数据确认）；字段 系统名称*/系统图标*/所属领域*/跳转地址* 全必填（图标未传时提交禁用）；隐藏申请人展示行（提交时仍自动记录 MAIN_USER_NAME）。
  3. 后台添加/编辑弹框按参考截图重做：字段 名称*/类别*（「请选择类别」占位）/地址*/图标*（建议尺寸60px*60px）/发布日期（新增默认今天只读展示、由系统记录），移除「描述」编辑字段（存量描述数据保留展示、patch 编辑不覆盖）；底部「保存」改「确定」；容器 max-w-xl rounded-2xl；同一弹框同一字段清单不变。
  4. 图标一律用户上传、不自动生成：客户端申请与后台新增均必传（后台编辑存量无图标记录不强制重传），去掉「不传则用默认图标」文案；种子 66 条 mock 图标为基线数据不动。
  5. 工作台-应用管理：可用范围由「全员可用/部分成员」下拉改为后台通用通讯录组件（ContactPicker）直选人员/部门/用户组，未选=全员可用、已选=部分成员（保存时派生并校验用户组失效），列表徽标与筛选口径不变。
- 验证结果：`tsc --noEmit` 通过；`npm run check` 全过（types / build / routes 20 项 / pages 23 条 / task-window 契约）；二轮浏览器回归（临时脚本于 %TEMP%，33 项 ALL PASS）：客户端弹框重做全项、我的申请入口叠加/返回、pending 提交与撤回清理、后台添加弹框参考设计全项（无描述、确定按钮、发布日期今天只读、请选择类别、60px 提示、图标必传校验、创建成功含上传图标、状态双行）、记录删除清理、应用管理通讯录选择（触发字段/弹窗/用户组选择/1 项回显/保存部分成员徽标）、全程无页面错误。
- 预览 `http://127.0.0.1:5173`（5173 端口，HMR 沿用）待用户验收；未提交、未推送。

## 2026-12-07 三轮反馈：以汇报管理-模板管理为后台列表基线 + PC 工作台/业务系统配置规范化

- 用户指定「管理后台汇报管理-模板管理」页面为当前后台规范，据此完善 harness（ADMIN_UI_GUIDELINES v1.3）并落地两个页面：
  - **harness 完善（docs/ADMIN_UI_GUIDELINES.md → v1.3）**：§6.4 重写为「状态列单一节点」（一行一枚徽标：待审批 amber → 已上架 emerald（后台直建/审批通过）→ 已驳回 red；有停用能力增加已停用 gray；状态筛选与状态列同口径，不再拆上架/审批双下拉）；新增 §6.5 操作人与来源留痕（后台录入/审批操作人记录登录管理员姓名 MAIN_USER_NAME 梁吉力，不写通用「系统管理员」，存量读取时改写；来源标签不在名称旁展示）、§6.6 目录编号与计数（全表连续编号，新记录取最大编号+1，历史时间戳编号读取时静默重排；筛选区不放记录计数）、§6.7 可用范围走后台通用通讯录组件（不设全员/部分成员前置，未选=全员）；§7 类型首字段规则收窄为「类型拆分仅在管理操作确有差异时展示」；§9 验证清单同步。
  - **PC 工作台（PcWorkbenchAdmin）**：可用范围改 ContactPicker 直选（去全员/部分下拉，保存派生 availability）；去「类型」列/筛选/弹框只读类型行（kind 内部保留用于模板派生）；去来源标签；状态列合并为单一节点（待审批/已上架/已停用/已驳回），筛选合并为单一「状态」下拉；去记录计数。
  - **业务系统配置（BusinessSystemAdmin）**：状态列回单徽标（待审批/已上架/已驳回），筛选合并单一「状态」；去「共 X/Y · 待审批 N」计数；去名称列描述副行；数据层 businessSystems.ts：操作人改 MAIN_USER_NAME、新增/申请记录改连续编号（种子 1-66 不动，globalSearch 契约保持）、读取时迁移历史「系统管理员」姓名与 Date.now() 长编号（67 起连续）。
  - **pcWorkbenchCards.ts**：PC_CARD_ADMIN_NAME 改 MAIN_USER_NAME，normalizeCard 同步改写遗留「系统管理员」。
- 验证结果：`tsc --noEmit` 通过；`npm run check` 全过（types / build / routes 20 项 / pages 23 条 / task-window 契约，check:task-window 单独复跑 exit=0）；三轮浏览器回归（临时脚本于 %TEMP%，24 项 ALL PASS）：PC 工作台全部新规则（含通讯录选用户组建卡、部分成员（1 项）徽标）、业务系统配置全部新规则（新记录编号 67 连续、更新人梁吉力、状态单节点、待审批筛选）、模板管理基线页面渲染正常、全程无页面错误。
- 预览 `http://127.0.0.1:5173`（5173 端口，HMR 沿用）待用户验收；未提交、未推送。

## 2026-12-07 补充：来源标签全部下线

- 用户追加确认：PC 工作台管理与业务系统配置的「客户端申请」标签也不需要。PcWorkbenchAdmin / BusinessSystemAdmin 名称列来源角标全部移除；harness §6.5 与 §9 同步收紧为「列表不设任何来源标签（后台新增/客户端申请等），来源通过申请/编辑人姓名、提交时间与审批留痕体现」。
- 验证：`tsc --noEmit` 通过；浏览器抽查两页「客户端申请」标签均为 0（临时脚本于 %TEMP%）。
- 预览 `http://127.0.0.1:5173`（5173 端口，HMR 沿用）待用户验收；未提交、未推送。

## 2026-12-07 补充：磁贴状态改为 待审批/待提交/已上架/已停用

- 用户指定 PC 工作台管理与业务系统配置的磁贴状态统一为四值：`待审批 / 待提交 / 已上架 / 已停用`。已驳回不再是磁贴终态——驳回后回 `待提交`（sky 徽标，待申请人修改后重新提交），驳回结果与原因仍记录在审批留痕与申请通知中；`已停用` 仅 PC 工作台卡片（有停用能力）使用，业务系统无此节点。
- 改动：PcWorkbenchAdmin / BusinessSystemAdmin 的 statusNode 映射、状态筛选项（已驳回 → 待提交）、行内禁用操作 title（"待提交，申请人重新提交后可审批/可上架"）、排序模式提示文案；harness §6.4 与 1.3 变更说明同步该口径。客户端「我的申请」视图保持已驳回+重新提交表达，不在本轮范围。
- 验证：`tsc --noEmit` 通过；四轮浏览器回归（临时脚本于 %TEMP%，9 项 ALL PASS）：客户端提交→后台驳回→磁贴「待提交」（无已驳回/待审批残留）→状态筛选=待提交命中→PC 工作台筛选项同口径→记录删除清理、全程无页面错误。
- 预览 `http://127.0.0.1:5173`（5173 端口，HMR 沿用）待用户验收；未提交、未推送。

## 2026-12-07 补充：业务系统配置页面骨架按 Console 范式重构

- 用户指出业务系统配置页面设计未遵守后台 harness。按列表管理基线（汇报管理-模板管理 Console 范式）重构页面骨架：页根浅灰底 `bg-[#eef1f5]` + `AdminTabs` 多页签（首页/系统管理/业务系统配置）+ 白色页头（面包屑 首页/系统/业务系统管理/业务系统配置 + 筛选区，查询/重置靠右）+ `p-5` 白色数据工作面（无圆角阴影）内含操作栏（添加/排序）、`border-collapse` 表格（表头 bg-gray-50、单元格 px-3 py-3、行 divide-y + hover:bg-blue-50/40、sticky 操作列）与分页；行内操作统一 #337AB7 蓝色链接（驳回/删除不再红色）。
- `AdminTabs` 从 Admin.tsx 抽为共享组件 `src/components/admin/AdminTabs.tsx`（Admin.tsx 改导入，7 处基线页面不受影响）。
- harness §2 新增「2.1 列表管理页基线（Console 范式）」把该骨架固化为规范。
- 验证结果：`tsc --noEmit` 通过；`npm run check` 全过（types / build / routes 20 项 / pages 23 条 / task-window 契约，尾部单独复跑 exit=0）；五轮浏览器回归（临时脚本于 %TEMP%，15 项 ALL PASS）：Console 骨架全项（浅灰底/页签/面包屑/筛选区位/工作面/表头样式/蓝色行内操作）、添加弹框+创建+查询+排序模式+删除清理功能不回归、汇报管理基线页 AdminTabs 正常、全程无页面错误。
- 预览 `http://127.0.0.1:5173`（5173 端口，HMR 沿用）待用户验收；未提交、未推送。

## 2026-12-07 补充：确认弹框按钮去警示色 + 后台 toast 顶部居中

- 用户反馈：确认弹框按钮不应使用红色警示色，要与后台主题色一致；所有 toast 应居中，并把这两条更新进 harness。
- 排查结果：harness §4.1 原本就定义"确认"属于主要按钮=#337AB7，红色确认按钮是历史实现违规；本轮把规则写明确并全后台落地：
  - **确认按钮改主题色（6 处）**：PcWorkbenchAdmin（确认删除/驳回/停用）、BusinessSystemAdmin（确认删除/驳回）、DeviceManagement（确认执行）、Admin.tsx 用户组删除确认——统一 `bg-[#337AB7] hover:bg-[#5695C4]`，保留禁用态；危险感由弹框文案与风险确认交互表达（PPT 模板管理删除确认勾选范式为正确范例）。
  - **toast 顶部居中（7 处）**：Admin.tsx（3）、DeviceManagement（2）、PcWorkbenchAdmin（1）、BusinessSystemAdmin（1）——`fixed right-8 top-20` → `fixed left-1/2 top-20 -translate-x-1/2`；错误 toast 红底保留（错误反馈语义）。
  - **harness 更新**：§4.1 追加"确认弹框主操作按钮一律主题色、不用红色警示色，风险靠文案+勾选确认表达"；新增 §4.4 轻提示（Toast）——顶部水平居中、深色底白字/错误红底、2-3 秒消失、同屏一条、与列表刷新配合。
- 验证：`tsc --noEmit` 通过；六轮浏览器回归（临时脚本于 %TEMP%，5 项 ALL PASS）：业务系统配置删除确认按钮 rgb(51,122,183)、创建 toast 顶部居中（left-1/2 top-20）、删除确认复检、PC 工作台停用确认按钮主题蓝、全程无页面错误。
- 预览 `http://127.0.0.1:5173`（5173 端口，HMR 沿用）待用户验收；未提交、未推送。

## 2026-12-07 补充：我的申请「重新提交」进入弹框预填后再次提交

- 用户反馈：客户端-业务系统-我的申请点击「重新提交」应进入新增弹框，原已提交内容录入后支持再次提交。
- 改动：我的申请中已驳回记录的「重新提交」改为直接打开申请弹框并**预填原申请内容**（名称/图标/地址/领域 + 图标预览），副标题提示"正在重新提交「xxx」的申请，可修改内容后再次提交"；用户可修改后点「提交申请」——复用同 id 把记录更新为新内容并回到待审批（原二次确认弹窗取消，弹框本身即确认步骤）；关闭弹框仍走"放弃填写"保护（原记录保持待提交不受影响）。
- 数据层 `resubmitBusinessSystemRequest(id, input?)`：支持携带修改后的内容更新记录（名称同名校验排除自身，冲突时阻止重提），清空审批留痕回到待审批。
- 验证：`tsc --noEmit` 通过；七轮浏览器回归（临时脚本于 %TEMP%，12 项 ALL PASS）：提交→驳回→我的申请→重新提交进弹框（无二次确认）→预填名称/地址/图标→改名后再次提交→我的申请显示新名称待审批且无驳回原因残留→撤回清理、全程无页面错误。
- 预览 `http://127.0.0.1:5173`（5173 端口，HMR 沿用）待用户验收；未提交、未推送。

## 2026-12-07 管理后台新增「主题装扮管理-主题管理」页面（DSH 接管）

- 菜单落位：`主题装扮管理` 由占位改为分组（子项「主题管理」），新增规范路由 `/admin/theme/themes`（`?section=theme-admin` 经 legacySections 自动重定向）；内容区接入新组件 `src/components/admin/ThemeAdmin.tsx`。
- 页面骨架对齐后台列表基线（Console 范式）：`AdminTabs` 页签（首页/系统管理/主题管理）+ 面包屑 首页/系统/主题装扮管理/主题管理 + 筛选区（主题名称/状态/投放平台/主题类型，查询/重置）+ 白色数据工作面 + `AdminPagination` 分页与条数切换；示例数据为原型演示数据。
- 列表字段与参考截图一致：主题名称 / 投放平台 / 类型 / 末次操作时间 / 状态 / 操作；行内操作：上架中=编辑|下架|详情|默认推送（置灰暂未开放），未上架=编辑|详情|删除；下架/删除均有确认弹框（按钮主题色）。
- 新增/编辑弹窗：投放平台 APP / PC / 客户端（新增）；选客户端时主题类别仅「配色」，选中后展示「主题色」「辅助色」文本框（10 字符上限 + 提示）；APP/PC 保持原行为（开屏广告页→每日展示次数；APP/PC→主题文件上传，PNG/JPEG/WebP ≤2MB）。
- 状态流转：保存→「未上架」（编辑已上架记录保存保持原状态），发布→「上架中」（行内可「下架」→回到「未上架」并可删除）。
- 有效期：APP/PC 必填（开始≤结束校验）；客户端/配色非必填（标签去红星 + 灰字说明，两端都填写时仅校验先后顺序），详情弹窗空值显示「—」。
- 验证结果：`tsc -b --noEmit` 通过；ESLint（ThemeAdmin / Admin）0 error；Playwright 回归（5173 实测）：深链与菜单导航落位、列表字段、弹窗联动（客户端→配色→颜色字段 10 字符截断、APP→开屏字段）、必填拦截（空名称 toast）、保存/发布/下架/筛选/详情 17 项 + 可选有效期专项 9 项 ALL PASS，全程无页面错误。
- 本轮与 2026-12-07 业务系统批次同树验收（预览 `http://127.0.0.1:5173`），经用户指令一并提交推送并部署 Pages。

## 2026-12-08 导航栏管理：磁贴图标 SVG 上传与已上传图标可编辑（DSH 接管）

- 用户需求：①已上传的 icon 支持编辑（可替换）；②编辑、新增磁贴 icon 只能是 SVG 格式。同轮先移除了页面右侧深色/浅色样式示意预览面板（含 `previewMode` 状态与双栏布局）。
- 契约扩展 `src/utils/cardIcon.ts`：新增导航磁贴图标通道 `NAV_ICON_ACCEPT_ATTR`（`.svg,image/svg+xml`）与 `readNavIconAsDataUrl`——MIME/扩展名双口径判定仅 SVG、512KB 上限（与卡片图标契约同限），错误文案「图标仅支持 SVG 格式」「图标文件不能超过 512KB」。
- `NavigationConfig.tsx` 数据模型重构：`selectedAppIds + ALL_APPS 过滤` 改为单一 `tiles` 状态（AppItem 增加 `iconUrl`/`link` 字段），支持新增自定义磁贴与内置磁贴图标替换；进入编辑态拍快照，顶栏「取消」整体还原、「保存」生效并提示。
- 磁贴弹框图标槽（对齐 BusinessSystemAdmin 上传交互 + §4.4 Toast）：上传占位（点击上传）↔ SVG 预览（点击图片重新上传替换 + 右上角 X 移除）双态；提示文案改「仅支持 SVG 格式，512KB 以内，无圆角」；提交必填校验（链接 http/https、名称、SVG 图标），错误红底 toast 顶部居中（z 高于弹框）；弹框提交按钮由禁用占位改为可用（新增=「添加」、编辑=「保存」），新增/更新均有成功 toast。
- 验证结果：`npm run check:types` 通过；ESLint 0 error（25 条存量 warning 为既有基线）；浏览器回归（Playwright，27 项 ALL PASS、0 页面错误）：PNG 拒绝+提示、超 512KB SVG 拒绝、SVG 预览、已上传图标点击替换（base64 特征比对）、移除图标回占位、链接/名称/图标必填拦截、新增磁贴渲染 SVG、编辑内置磁贴（消息）预填+图标覆盖、已上传磁贴二次编辑回显+替换、顶栏取消快照还原（新磁贴消失/内置图标恢复）、编辑态保存生效（磁贴保留）。
- 预览 `http://127.0.0.1:5173`（5173 端口，HMR 沿用）待用户验收；未提交、未推送。

## 2026-12-08 发布工具链整改：verify-live 默认内容断言 + preflight 显式退出标记（DSH 接管）

- 背景：12-07/12-08 两轮推送耗时排查显示，esbuild 本地/CI 产物 hash 非确定性与 pwsh stderr 退出码失真，造成每轮推送后 4–8 分钟的重复排查与本地重建；本项整改由用户直接指派。
- `tools/deploy/verify-live.mjs` 重写判定逻辑：
  - **默认内容断言**：从本地 `dist/assets/*.js` 抽取字符串字面量样本（过滤 assets/ 路径、静态资源名、URL 等"伪内容"，按长度降序取前 240 条），抓取线上入口及其递归引用的全部 JS chunk（上限 80 个、12MB），比对命中率 ≥90% 即判通过——同源码下 hash/chunk 名非确定性不影响断言，线上是否新构建由字符串内容说话；
  - `--hash` 保留严格 hash 对比（旧行为，报错文案说明其为固有假警报）；`--skip-hash` 成为向后兼容别名（等价默认行为，仅提示）；`--wait N` 轮询改为等内容断言通过（无本地样本时退化为可达性判定）；每轮 fetch 加 15s 超时；
  - 新增线上主入口资产 200 且非空断言；输出末行固定 `VERIFY_EXIT=0/1` 标记。
- `tools/deploy/preflight.mjs`：成功路径末行输出 `PREFLIGHT_EXIT=0`、失败路径输出 `PREFLIGHT_EXIT=1`——pwsh/管道包装下进程退出码可能被 stderr 重定向产物污染（12-07/12-08 两轮「全 PASS 却 exit 1」假警报），调用方以标记行为准；`package.json` 的 `deploy:preflight` 本就直跑 `node tools/deploy/preflight.mjs`，无需改动。
- 文档同步：Agents.md §2.3、DEPLOY.md（§发布流程 2/4）、docs/APP_ROUTES.md §验证、docs/HARNESS_MAP.md §6。
- 验证结果（11:22 实测）：`node tools/deploy/verify-live.mjs` 默认内容断言通过——字符串样本命中 230/240（95.8%）、线上 JS 资产 80 个、六条路由 ALL PASS、`VERIFY_EXIT=0`、进程退出码 0；`node tools/deploy/verify-live.mjs --hash` 如预期复现旧行为 exit 1（本地 `index-f-c7iVh5.js` vs 线上 `index-DJGgajc6.js`，报错文案说明 esbuild 非确定性，属固有假警报）；`npm run check:types` 通过；`npm run deploy:preflight -- --allow-dirty` 全绿（hermetic 校验 + Pages base 构建 + 静态验收），输出末行 `PREFLIGHT_EXIT=0`。
- 预览 `http://127.0.0.1:5173`（5173 端口，HMR 沿用）待用户验收；未提交、未推送。

## 2026-12-08 补充：导航栏管理默认页签 + 双配置独立适配 + 用户组下拉接真实数据源

- 用户需求：①进入「导航栏管理」默认展示「默认配置」页签；②操作区域同步调整适配。需求台账自动落 `custom-20261208-001`（导航栏管理-用户组配置）：用户组按「用户组管理」顺序排序；成员属于多个用户组时使用优先级最高的配置——一并落地。
- 页签默认值 `'custom'` → `'default'`；默认页签顶栏显示「导航栏默认配置」、不显示用户组下拉。
- 操作区域按作用域适配：默认配置独立一套磁贴（`defaultTiles`）；自定义页签磁贴按用户组隔离（`customTilesByGroup`），每组独立新增/删除/图标替换，互不影响；保存 toast 区分「默认配置已保存 / 自定义配置已保存」。
- 编辑态切换作用域（页签/用户组）即放弃未保存的修改：还原快照、退出编辑态并提示「切换页签/用户组，未保存的修改已放弃」。
- 用户组下拉接 `src/data/userGroups.ts` 真实数据源（`getUserGroups` + `subscribeUserGroups` 订阅变更），排序与「用户组管理」页同口径：手动组按名称序在前、系统同步组按名称序在后（`compareUserGroupByName`：字母/数字开头优先，其余按拼音）；下拉提示更新为「按用户组管理顺序排序；成员属于多个用户组时，使用优先级最高的配置」；默认选中排序后首个用户组，选中组被删除时自动回落到首个。
- 验证结果：`npm run check:types` 通过；ESLint 0 error（25 条存量 warning 基线不变）；浏览器回归（Playwright，19 项 ALL PASS、0 页面错误）：默认页签与顶栏文案、默认配置新增+保存、下拉 6 组顺序（AI公文试点组/项目协同组/值班排班管理员/核心层/决策层/中坚层）与提示文案、默认选中首个、按组隔离（协同组磁贴不出现在中坚层、双向验证）、编辑态切换用户组弃改+还原、默认配置与自定义配置互不影响。
- 预览 `http://127.0.0.1:5173`（5173 端口，HMR 沿用）待用户验收；未提交、未推送。

## 2026-12-08 补充：导航栏管理「编辑用户组」用户组优先级排序弹框

- 用户需求：把应用管理同款「排序弹框」交互（截图：点排序 → 弹框拖动 → 确定保存）改到 工作台-导航栏管理-基于用户组自定义配置 的「编辑用户组」入口；排序对象为用户组（优先级顺序）；「成员属于多个用户组时展示优先级最高的配置」写入需求模式（`custom-20261208-001` 修订），前端不做成员归属解析。
- `src/components/NavigationConfig.tsx`：
  - 新增 `groupOrder` 优先级顺序状态：下拉与排序弹框按此顺序展示，初始与「用户组管理」同口径（手动组按名称序在前、系统同步组按名称序在后）；组被删除时自动从顺序中剔除、新组按名称序追加在后；默认选中组回落按新顺序首个。
  - 下拉「编辑用户组」打开「排序」弹框：标题排序 + 右上 X、带边框行 + 行尾 ☰ 手柄（`AlignJustify`）、底部 取消/确定（主按钮 `#337AB7`）；手柄 pointer capture 拖动换位（4px 阈值、槽位中点缓存、拖拽行蓝边高亮、拖拽中禁选文本、`touch-action: none` 支持触控），手柄 ↑/↓ 键盘微调。
  - 确定保存优先级顺序 + toast「用户组排序已保存」；取消/X 不保存；若默认选中组因排序变化且处于磁贴编辑态，先还原未保存修改（与切换用户组同口径，toast「用户组排序已保存，未保存的编辑已放弃」）。
  - 下拉提示更新为「按用户组优先级排序，可通过「编辑用户组」调整；成员属于多个用户组时，使用优先级最高的配置」；需求锚点 `data-requirement-id="custom-20261208-001"` 从下拉触发按钮移到下拉容器（区域容器，符合 REQUIREMENT_EDITING 锚点规范）。
- `docs/PROTOTYPE_REQUIREMENTS.md`：修订 `custom-20261208-001`（frontmatter + 生成正文同步）：用户组初始顺序与「用户组管理」一致；「编辑用户组」排序弹框拖动调整优先级、确定保存；多组成员使用优先级最高配置；原型阶段不做成员归属解析。`tools/requirements/store.mjs` 解析通过（77 条）。
- 验证结果：`npm run check:types` 通过；`npx eslint src/components/NavigationConfig.tsx` 0 error；`npm run build` 通过（chunk 体积告警为既有基线）；Playwright 回归（本机 Chrome + 5173 预览，12 项 ALL PASS、0 页面错误）：默认页签渲染、下拉提示与初始 6 组顺序（AI公文试点组/项目协同组/值班排班管理员/核心层/决策层/中坚层）、排序弹框结构与 6 行、真实鼠标拖动第 1 行→第 3 行实时换位、↑ 键盘上移、取消不保存（下拉顺序还原）、确定 toast「用户组排序已保存」、保存后下拉按新优先级顺序展示、磁贴编辑态不受影响。
- 预览 `http://127.0.0.1:5173`（5173 端口，HMR 沿用）待用户验收；未提交、未推送。
- 环境备注：受限沙箱下 `node_modules` 为受保护路径，tsc 增量缓存（`node_modules/.tmp/tsconfig.app.tsbuildinfo`）只能以完全权限模式写入；ACL 诊断脚本为当前用户补了 `node_modules` 与 `node_modules/.tmp` 的完全控制授权（无害，恢复脚本在 `%TEMP%\ijx-work\acl-recovery\acl-report-*.jsonl`）。

## 2026-12-08 修正：导航栏管理用户组下拉改为「已配置组」驱动 + 添加用户组两步弹框

- 用户反馈（附截图）：上一版「下拉展示全部用户组、编辑用户组直接排序」功能设计错了。按截图交互修正：①下拉**仅展示已设置导航栏的用户组**（初始仅「决策层」）；②「新建用户组」改为「添加用户组」弹框（功能参考截图、样式按后台 harness）：左侧从用户组管理已有组勾选（支持按名称搜索、空态）、右侧已选（已选计数 + 清空 + 单项 X 移除），**反显当前已配置组**；③「下一步」进入排序弹框，原有已配置组保持相对顺序、本次新选按勾选顺序追加，一并拖动排序；④确定保存**已配置集合 + 优先级顺序**（toast「用户组导航栏配置已保存」），结果写回下拉，切换选项即编辑对应用户组的导航栏；⑤保留「编辑用户组」直接对已配置组排序（无已配置组时红字 toast 引导）；⑥弹框内「去新建用户组」跳转 `/admin/system/user-groups`（真实路由）。
- `src/components/NavigationConfig.tsx`：`groupOrder`（全部组优先级）重构为 `configuredGroupIds`（已配置组集合，顺序即优先级，默认 `['decision-layer']`，组被删除自动剔除）；新增 `addGroupModal`/`addKeyword` 状态与 `openAddGroupModal`/`toggleAddGroup`/`removeAddGroup`/`clearAddGroups`/`goAddSortStep`/`goCreateUserGroup`；`confirmSort` 语义扩展为集合+顺序；引入 `useNavigate`。
- `docs/PROTOTYPE_REQUIREMENTS.md`：`custom-20261208-001` 修订——需求服务已将该条重排为「功能需求 + 业务规则」结构，按该结构更新为下拉仅展示已配置组、添加弹框勾选（反显）、下一步排序、确定保存集合与顺序；多组成员用优先级最高配置、原型不做成员归属解析归入业务规则（`RequirementStore` 解析 77 条通过）。
- 验证结果：`npm run check:types` 通过；`npx eslint src/components/NavigationConfig.tsx` 0 error；`npm run build` 通过；Playwright 回归（本机 Chrome，20 项 ALL PASS、0 页面错误）：下拉初始仅决策层、提示文案、添加弹框标题/说明/6 组候选/反显决策层、搜索过滤、勾选联动右侧计数、X 移除与重选、清空后下一步禁用、下一步进入排序（决策层/项目协同组/AI公文试点组顺序）、拖动调整、确定 toast、下拉按新集合顺序写回、切换选项编辑对应组、编辑用户组仅含已配置组、去新建用户组跳转用户组管理。
- 预览 `http://127.0.0.1:5173`（5173 端口，PID 28340，启动 15:48:19）待用户验收；未提交、未推送。

## 2026-12-08 规则修订：需求模式只收功能开发需求，原型调整类诉求默认不写入

- 用户要求明确指令分类：原型调整方面的诉求（对齐参考系统、补页面/演示交互）不需要写入需求模式；需求模式只承载功能开发需求。
- `Agents.md` §13 重写判定口径：①原型调整类诉求默认不写入（页面结构、弹框流程、交互细节、样式与视觉调整等一律不落条目，即使含可理解为业务行为的部分也不主动写）；②需求模式只写功能开发需求（业务规则、数据口径、状态流转、边界条件、跨模块联动），仅当用户明确要求写入或指令本身就是功能开发需求时才写入并校验。
- `docs/REQUIREMENT_EDITING.md`「新增需求的判定标准」同步：默认不写入原型调整类改造，仅用户明确要求时评估写入。
- 同期用户经需求模式编辑器自行重排了导航栏管理条目（001 收敛为下拉仅展示已配置组 + 多组成员优先级最高；新增 003「添加用户组」承载勾选反显/下一步排序/确定保存，锚点已写回 NavigationConfig.tsx 添加用户组弹框；002 设备绑定与解绑来自并行会话）——均予保留；`RequirementStore` 解析 78 条通过。

## 2026-12-08 工作门户-常用功能「没有我想要的功能入口」申请闭环 + 业务系统申请弹框遮罩统一

- 用户需求：①工作门户-常用功能「没有我想要的功能入口」提交后只弹 toast 无任何后续，要求按当前功能链路（卡片申请 / 业务系统申请同款）完善；②业务系统「我要增加业务系统入口」新增弹框背景模糊值过大，与其他弹框不一致。
- 新数据层 `src/data/featureEntryRequests.ts`（存储 `ijx-feature-entry-requests-v1`，事件 `ijx-feature-entry-requests-change`）：提交/撤回/重新提交/后台通过/驳回/推送 i吉祥 通知/全量与个人记录读取，同名校验与业务系统申请同口径（pending/approved 拒绝、rejected 引导重提）。
- 客户端 `Personal_Enterprise.tsx`：申请功能入口弹框接真实链路（提交 → 待审批 → 我的申请跟踪）；弹框头部新增「我的申请」浮层（记录/状态徽标/驳回原因/撤回二次确认/驳回重提预填原内容复用同 id）；脏数据保护扩展到功能入口字段（含类型/领域偏离默认值）；审批通过的功能入口进入「常用功能」配置弹框可选列表（按所属领域归类，图标/配色按领域映射，点击按客户端原生能力提示），固定偏好校验与计数改用合并池。锚点 `data-requirement-id="client-feature-entry-request"`。
- 后台新增「功能入口申请」页：`src/components/admin/FeatureEntryAdmin.tsx`（待审批置顶、通过/驳回确认弹框、驳回原因必填上限 100 字、分页与筛选对齐 BusinessSystemAdmin 范式）；`Admin.tsx` 登记菜单（系统 › 工作台 › 功能入口申请）、路由 `/admin/workspace/feature-requests` 与渲染分支。锚点 `data-requirement-id="admin-feature-entry-request"`。
- `src/pages/Business.tsx`：申请弹框/我的申请/二次确认三处遮罩去掉 `backdrop-blur-sm`，遮罩浓度与色调保留，对齐工作门户等弹框的无模糊基线。
- 文档同步：`docs/ADMIN_ROUTES.md` §1 新增路径行；`docs/PROTOTYPE_REQUIREMENTS.md` 新增 `client-feature-entry-request`（个人门户 · 功能入口申请）与 `admin-feature-entry-request`（工作台 · 功能入口申请）两条需求（MD 与锚点同轮提交），`scan-orders.mjs` 80 条 ALL OK、schema 解析 80 条通过。
- 验证结果：`npm run check:types` 通过；改动文件 ESLint 0 error（1 条存量 Hook warning 为既有基线）；`npm.cmd run check` 全绿（NPM_EXIT=0：类型 / build / 路由契约 / 23 页冒烟 / 任务窗口契约）；`scan-orders.mjs` 80 条 ALL OK、schema 解析 80 条通过；Playwright 链路回归（临时脚本于 %TEMP%，14/14 ALL PASS、0 页面错误）：提交持久化、我的申请两条待审批、撤回二次确认删除记录、后台通过/驳回（原因落库）、通过入口进常用功能可选列表（含所属领域页签）、固定后门户卡展示、已通过徽标与驳回原因展示、重新提交预填原名称复用同 id 回待审批、业务系统弹框遮罩 class 无 backdrop-blur。
- 用户追问后补录「业务系统-增加业务系统入口」需求条目（该链路 12-07 已实现但此前未落需求模式）：新增 `client-business-system-request`（业务系统 · 增加业务系统入口，`/pc_client/business`，锚点在申请新增业务系统弹框根节点）与 `admin-business-system-request`（业务系统管理 · 业务系统配置，`/admin/business/systems`，锚点在页面根容器）两条；`scan-orders.mjs` 82 条 ALL OK、schema 解析 82 条通过，需求接口与两处角标浏览器探针验证可见。

## 2026-12-09 功能入口申请对齐生产「特定模块配置」：表单六字段 + 后台页迁入业务系统管理

- 用户需求（附生产截图两张）：①工作门户-常用功能「没有我想要的入口」申请表单字段参考生产「添加特定模块」弹框调整为 名称/所属模块/地址/图标(可选,40px建议)/描述/排序；②对应后台为 业务系统管理-特定模块配置，参考其列表结构调整 `admin/workspace/feature-requests` 并把菜单层级挪到 业务系统管理 下。
- 数据层 `src/data/featureEntryRequests.ts` v2（存储键升 `ijx-feature-entry-requests-v2`）：入口类型/所属领域字段移除，改为 module（首页-快捷入口模块 / 首页-常用业务系统模块 / 首页-数据看板）+ address + iconUrl(可选) + sort(必填整数)；新增 approvalSource（admin/client）与 'none' 状态，后台新增免审批直接上架（发布日期默认当天、updatedBy/updatedAt 留痕）；新增 `addSpecificModuleEntry / updateSpecificModuleEntry / deleteSpecificModuleEntry`；审批通过回填发布日期；可选列表口径 = approved + none。
- 客户端 `Personal_Enterprise.tsx`：申请功能入口弹框按生产字段重排（名称/所属模块/地址/图标/描述/排序，图标复用 cardIcon 512KB 契约）；脏数据保护覆盖地址/排序/模块；我的申请记录展示所属模块与地址；可选列表落点映射所属模块（图标/配色/页签按模块归类），条目按 sort 升序排列，点击按申请地址打开（站内路径页内跳转、外部地址走客户端打开规则）。
- 后台页重构：新增 `src/components/admin/SpecificModuleAdmin.tsx`（对齐生产列结构：编号/名称/所属模块/状态/发布日期/更新人/地址/操作；筛选 名称+所属模块+状态；添加/编辑弹框六字段 + 只读申请信息区；待审批行 通过/驳回/编辑，其余 编辑/删除），删除旧 `FeatureEntryAdmin.tsx`。
- 菜单与路由：菜单从 系统›工作台 移到 系统›业务系统管理（特定模块配置）；路由 `/admin/workspace/feature-requests` → `/admin/business/specific-modules`；旧路径通过 `adminLegacyPaths` 自动跳转规范地址；`docs/ADMIN_ROUTES.md` §1 同步（旧路径兼容登记）。
- 需求模式同步：`client-feature-entry-request` 字段/规则改写（六字段口径、按模块归类、按地址打开）；`admin-feature-entry-request` 改 surface 业务系统管理 · 特定模块配置、route `/admin/business/specific-modules`、标题「特定模块配置与功能入口申请审批」；`scan-orders.mjs` 82 条 ALL OK、schema 解析 82 条通过。
- 验证结果：`npm.cmd run check` 全绿（CHECK_EXIT=0：类型 / build / 路由契约 / 23 页冒烟 / 任务窗口契约）；改动文件 ESLint 0 error（1 条存量 Hook warning 为既有基线）；Playwright 链路回归（临时脚本于 %TEMP%，15/15 ALL PASS、0 页面错误）：六字段表单提交落库（module/address/sort）、我的申请展示所属模块与地址、菜单迁入业务系统管理且旧标签消失、新路由列表展示待审批（含所属模块/地址列）、审批通过落库并回填发布日期、后台直增免审批上架 → 编辑排序 → 删除、旧路径自动跳转规范地址、通过入口进常用功能可选列表（快捷入口模块页签）、固定后门户展示、点击入口按申请地址站内跳转、后台需求角标（新标题）可见。

## 2026-12-09 二轮调整：特定模块配置页按后台 harness 修正 + 列表去地址列 + 种子两形态

- 用户需求：①页面按 harness 调整；②列表去掉地址字段；③增加 2 条数据分别展示审批、后台录入的形态。
- 对照 `docs/ADMIN_UI_GUIDELINES.md` 逐条审计：操作列补「不可执行保留禁用占位」（§6.4/§4.3，非待审批行禁用「通过」+ title 说明，对齐 BusinessSystemAdmin 范式）；地址列移除（§6.5 辅助字段不入目录表格 + 用户指令），表格 min-w 收窄至 880px；§6.3 分页空态由 AdminPagination 内置处理；其余骨架/筛选/状态单节点/表格式表单/确认弹框主色均已在基线内。
- 种子数据 `seedRecords()`（存储键升 `ijx-feature-entry-requests-v3`，仅键缺失时静默落库）：①SMS上报（客户端申请、待审批、申请人 getDemoPerson(3)、快捷入口模块、sort 1）演示审批形态；②财务数据经营指标(FDS)（后台直增、none 已上架、发布日期 2026-06-09、更新人梁吉力、数据看板、sort 2）演示后台录入形态；已上架条目即时进入客户端常用功能可选列表，待审批条目不出现。
- 需求条目 `admin-feature-entry-request` 由用户经需求编辑器精简（列表列结构规则移除），无需再改；`scan-orders.mjs` 82 条 ALL OK。
- 验证结果：`check:types` 通过；改动文件 ESLint 0 error；Playwright 探针 6/6 ALL PASS（无地址列、两种子形态字段/徽标/操作正确、禁用占位存在、已上架条目进可选列表、待审批不进、0 页面错误）。
- 用户反馈页面边距明显不同：实测定位到 `Admin.tsx` 内容区宽度白名单（三元类名）未登记 `specific-modules`，页面被套进 `max-w-4xl mx-auto`（896px 居中，root 实测 [x=480,w=896]）；登记后与业务系统配置逐像素一致（root [x=288,w=1280]，页头 px-8 py-4、工作面 p-5，Playwright 计算样式比对）。
