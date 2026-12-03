# 日程详情弹框（个人日程 / 会议 / 休假）开发方案（Harness 合规版）

> 目标：在原型项目中新增统一的**日程详情只读弹框**，覆盖日历页点击事件后当前直接进入编辑子窗口的交互。三类日程共用一套容器与字段渲染规则，仅字段集合、头部操作区不同。
>
> **本版已按项目 Harness 校验并整改**（2026-12-01）：视觉从「截图像素原样」改为「信息结构照截图 + 令牌合规映射」；组件复用共享 `Modal`；Mock 姓名合规；补齐需求模式与验证流程。
>
> 参考图（已归档，仅作信息结构对照）：`docs/assets/calendar-detail/schedule-626.png`（个人日程）、`leave-626.png`（休假·因公外出）、`meeting-626.png`（会议）。

---

## 0. 规范登记（实施前必读）

治理域：**PC 客户端**（`src/pages/`、`src/components/`），权威规范为根 `Agents.md` + `docs/UI_DESIGN_GUIDELINES.md` + `docs/CLIENT_INTERACTION_SURFACES.md`（依据 `docs/HARNESS_MAP.md` §1/§3）。

### 0.1 交互载体决策（SURFACES §8 要求"明确载体并记录理由"）

| 项 | 结论 |
| --- | --- |
| 载体 | **页面内居中 Modal**（复用 `src/components/interaction/Modal.tsx`） |
| 理由 | ① 只查看单条日程详情并就地编辑/删除，不涉及并行查看多个模块，也不属于大画布或长表单；② 删除确认本身必须是 Modal（`SURFACES` §3.3），详情与确认同层体验更连贯；③ 用户明确要求贴近参考图形态（飞书客户端居中详情卡）。 |
| 已排除 | Drawer（信息查看的默认载体，但会改变既有日历页的上下文关系与参考图信息组织）；Task Window（其职责为创建/编辑复杂表单，见 `SURFACES` §2）；Popover（承载不了头像网格与多字段）。 |
| 与创建/编辑的关系 | 「编辑」动作**不在弹框内改表单**，仍跳既有独立子窗口 `/pc_client/calendar/events/:eventId/edit`，符合 `Agents.md` §8「创建日程、预约会议及其编辑流程统一按独立子窗口」（[Agents.md](<D:\WorkBuddy_Workspace\IJX_Platform\Agents.md>#L121)）。 |

### 0.2 视觉取舍（本版口径）

采用「**结构保真 + 令牌合规**」：字段顺序、信息层级、行距节奏、头像/角标/网格形态按截图；宽度、圆角、字号、颜色、深色、hover 全部映射项目令牌。逐项映射见 §3.9。

### 0.3 本方案不得触碰的规范文件

`docs/UI_DESIGN_GUIDELINES.md`、`docs/CLIENT_INTERACTION_SURFACES.md`、`src/prototype/**` 本轮不改；如需修订规范，另开任务并单独评审。

---

## 1. 现状与替换范围

### 1.1 现状

- `src/pages/Calendar.tsx` 月格事件点击（约 L341-L353）直接 `openScheduleTaskWindow(...)` 打开编辑任务窗口，没有"先看详情"的只读层。
- `src/components/MeetingDetailDialog.tsx` 是**会议中心**的富详情弹框（签到/参会统计/录制/RTC），样式与参考图不同，与本方案职责不同。
- `CalendarEventRecord`（[meetingStore.ts](<D:\WorkBuddy_Workspace\IJX_Platform\src\store\meetingStore.ts>#L17-L26)）只有 `id/date/title/type/startTime/endTime/location/meetingId`，缺详情字段。

> **2026-12-04 修订（已实施）**：详情骨架已抽为通用组件 `src/components/detail/ScheduleDetailDialog.tsx`（头部标题/状态标签/时间行/操作区 + 召集人创建人 + 参与者头像网格 + 字段行 + 描述 + 自定义区块 + 底部操作）。`CalendarEventDetailDialog` 与 `MeetingDetailDialog`（会议中心）均改为复用该骨架，会议详情只叠加状态说明、参会统计、录制文件与受邀回复/入会底部动作。上文 §1.1 与 §1.3 中「`MeetingDetailDialog` 不动 / 基础信息区未来抽取」的表述作废。

### 1.2 本期范围

1. 新增 `CalendarEventDetailDialog`：按**日程类别**渲染，本轮只接入 3 类——个人日程、会议、休假（含子类型「因公外出」）。
2. 日历页事件点击改为打开详情弹框；编辑仍走既有任务窗口。
3. 扩展数据模型：新增 `category`（14 类枚举）与 `leaveType`，`removeCalendarEvent` + localStorage v2 迁移。
4. 三条合规演示数据（姓名走 `MAIN_USER_NAME` / `getDemoPerson`）。
5. 需求模式登记（本机编辑器维护，含根锚点）。

### 1.3 不在本期范围

- `MeetingDetailDialog`（会议中心）不动；其"基础信息区"未来可抽取复用，不在本轮。
- 头部「签」图标本期仅视觉 + toast，不接签到业务。
- 深色由令牌自动切换，不另造间距/圆角（`UI §5.1.8`）。
- 其余 11 类（公司会议、大事件、法定假日、调班、公共日历、AOC排班日程、公司值班、空勤排班、飞行任务、空勤排班训练任务、排班休息）本轮**不接入详情弹框**，点击后维持现状（进入编辑子窗口），仅在 `category` 枚举与月格配色中登记，后续按类别补字段。

---

## 2. 日程类别与本期接入范围

日历中的日程类别共 14 类（产品口径）：

| # | 类别 | 类别 ID | 本期详情弹框 |
| --- | --- | --- | --- |
| 1 | 个人日程 | `personal` | ✅ 接入 |
| 2 | 会议 | `meeting` | ✅ 接入 |
| 3 | 休假 | `leave` | ✅ 接入（子类型含「因公外出」等） |
| 4 | 公司会议 | `company-meeting` | ⏳ 待接入 |
| 5 | 大事件 | `milestone` | ⏳ 待接入 |
| 6 | 法定假日 | `statutory-holiday` | ⏳ 待接入 |
| 7 | 调班 | `shift-change` | ⏳ 待接入 |
| 8 | 公共日历 | `public-calendar` | ⏳ 待接入 |
| 9 | AOC排班日程 | `aoc-shift` | ⏳ 待接入 |
| 10 | 公司值班 | `company-duty` | ⏳ 待接入 |
| 11 | 空勤排班 | `aircrew-shift` | ⏳ 待接入 |
| 12 | 飞行任务 | `flight-task` | ⏳ 待接入 |
| 13 | 空勤排班训练任务 | `aircrew-training` | ⏳ 待接入 |
| 14 | 排班休息 | `shift-rest` | ⏳ 待接入 |

> **「外出」不是独立类别**，是「休假」的子类型（`leaveType`，如 `因公外出`）。休假详情标题取子类型名，不写死「因公外出」。
> 原参考图 2 对应「休假 · 因公外出」，不是第三种顶部类别。

### 2.1 本期三种类别的字段与差异

字段自上而下；**值为空的字段整行隐藏**（不占位、不显示 `--`）。

| 区块 / 字段 | 个人日程 | 会议 | 休假（示例：因公外出） |
| --- | :---: | :---: | :---: |
| 标题 | 事件标题 | 事件标题 | `leaveType`（如 `因公外出`） |
| 时间行 | ✅ | ✅ | ✅（格式不同，§5.1） |
| 头部操作：签 / 编辑 / 删除 / 关闭 | ✅ | ✅ | 仅**关闭** |
| 召集人 | ✅ | ✅ | — |
| 创建人 | ✅ | ✅ | ✅（首行） |
| 参与者汇总 + 头像网格 | ✅ | ✅ | ✅ |
| 会议室（纯房号） | `6404` | `6502` | — |
| 会议类型 | `部门级` | `处室级` | — |
| 提醒 | 标签「会议提醒」`提前15分钟` | 同左 | 标签「提醒」`无需提醒` |
| 周期 | `不重复` | `不重复` | `不重复` |
| 描述 | — | ✅ 可换行长文本 | — |
| 底部空操作条 | — | — | ✅（1px 线 + 空白，见 §3.6） |

汇总文案（逐字照截图，含全角括号与逗号后空格）：

```
共计6位 （1人接受， 0人拒绝， 5人未回复）
```

- 人数**含召集人本人**；顺序固定 接受 → 拒绝 → 未回复。

---

## 3. 视觉规范（令牌映射）

> **2026-12-01 评审修订（已实施）**：字号与按钮对齐 `UI §5.1.4` / `§5.1.6` 基线——标题 **16/600**（`text-xl`）、时间行 **13px**（`text-sm`）、正文与标签 **14px**（标签 600）、头部图标按钮热区 **36px**（`h-9 w-9 rounded-lg`，同 `MeetingDetailDialog`）、确认弹框按钮 **40px 高 / 最小宽 80px**。人员行与参与者网格按头像实际占位补垂直呼吸间距（人员行间距 10px、网格行距 12px、网格列宽 132px）；本节下文及 §3.9 中与之冲突的截图映射值以本注为准。

### 3.1 遮罩与面板（复用 Modal）

| 项 | 值 | 来源 |
| --- | --- | --- |
| 遮罩 | `bg-black/45`（Modal 默认） | `UI §5.1.6` |
| 宽度 | `max-w-[640px]`（Modal 内容类基准） | `UI §5.1.6` |
| 圆角 | `rounded-xl`(16px，Modal 默认) | `UI §5.1.6` |
| 面板底色 | `bg-white dark:bg-gray-900`（Modal 默认；深色由共享组件基线承担） | 共享 Modal |
| 最大高度 | `max-h-[90vh]`（Modal 默认），超出仅正文滚动 | — |
| 内部布局 | `Modal` 的 `header` 槽放自定义头部；`children` 为唯一滚动区 | Modal.tsx |

> 不新增自绘遮罩、body 滚动锁、焦点陷阱：这些统一由 `Modal` 承担（`SURFACES` §7 P2）。

### 3.2 头部（自适应，基准约 96-100px）

坐标以面板左上角为 (0,0)，所有内边距取 4px 基数：

| 元素 | 规格 |
| --- | --- |
| 内边距 | `px-6`（24px）；`pt-4`（16px）、`pb-4`（16px） |
| 标题 | `text-4xl`(24px)/`leading-8`/`font-semibold`，`text-[var(--ui-text-title)]`；单行 `truncate` + `title` 全文 |
| 时间行 | `text-3xl`(20px)/`leading-6`/`font-medium`，`text-[var(--ui-text-body)]`；距标题 `mt-2` |
| 分隔线 | `border-b border-[var(--ui-border)]`（#E4E7ED / 深色 #414243），通栏 |
| 操作区 | 绝对定位右上，`right-6 top-4`，`gap-2`，热区 `h-8 w-8`（32px）、`rounded-md` |
| 图标色 | 签/编辑/删除 `text-[var(--ui-text-weak)]`（#909399）；关闭 `text-[var(--ui-text-body)]`（#606266） |
| hover | 背景 `bg-[var(--ui-surface-selected)]`，图标转 `text-[var(--ui-text-title)]` |

操作位（右→左）：

| 位置 | 图标 | 尺寸 | 个人日程/会议 | 休假 |
| --- | --- | --- | :---: | :---: |
| 1 | 关闭 `X` | 18px，`strokeWidth 1.75` | ✅ | ✅ |
| 2 | 删除 `Trash2` | 16px | ✅ | — |
| 3 | 编辑 `Pencil` | 16px | ✅ | — |
| 4 | 签到 | 20px 圆环（`border` 1.5px）+ 居中「签」`text-2xs` | ✅ | — |

「签」用文本绘制，不引图标：

```tsx
<span className="flex h-5 w-5 items-center justify-center rounded-full border-[1.5px] text-2xs leading-none">签</span>
```

### 3.3 正文栅格

- 正文 `px-6`（24px）、`pt-6`（24px）、`pb-10`（40px）。
- 标签列 `w-[120px] shrink-0`；标签 `text-base`(14px)/`font-semibold`/`text-[var(--ui-text-title)]`；值 `text-base`(14px)/`text-[var(--ui-text-body)]`。
- 人员行 `h-9`（36px）；字段行 `h-8`（32px）；字段间无分隔线、无底色。
- 「参与者」为复合行：标签与汇总同排，网格挂下方。

纵向节奏（面板坐标，取 4px 基数）：

| 元素 | 间距 |
| --- | --- |
| 正文顶 → 召集人 | 24 |
| 召集人行 → 创建人行 | 0（行高 36 自带节奏） |
| 创建人行 → 参与者汇总 | 20 |
| 汇总 → 头像网格 | 28 |
| 网格 → 首个字段行 | 32 |
| 字段行间距 | 0（行高 32） |
| 描述 | 标签顶对齐，`py-2` |

### 3.4 人员行（召集人 / 创建人）

```
[标签 120px]  (●36)  10px 姓名
```

- 头像 `h-9 w-9 rounded-full object-cover`，**无角标**。
- 姓名 `text-base text-[var(--ui-text-body)]`，距头像 `ml-2.5`（10px）。

### 3.5 参与者网格

- 汇总 `text-base text-[var(--ui-text-body)]`。
- 网格 `grid grid-cols-[116px_116px_116px] gap-y-0.5`（3 列定宽，行距 2px；截图列距 115 → 116 取 4 的倍数）。
- 单元 = 头像 + 姓名横排；角标外缘距姓名约 6px。
- 超过 9 人随正文滚动，不做展开/收起。

### 3.6 底部

- 日程 / 会议：正文 `pb-10`（40px）留白，无分隔线。
- 休假（含「因公外出」等子类型）：使用 `Modal` 的 `footer` 空槽 → 1px `border-t border-[var(--ui-border)]` + 32px 空白（截图 20px；差 12px，属复用共享组件基线，可接受）。如需严格 20px，另立任务给 `Modal` 增加可选 `footerClassName`，本轮不做。

### 3.7 头像与回复角标

```
头像 36×36 圆形
└─ 角标 right-[-2px] bottom-[-2px]，16×16，2px 白描边（ring-2 ring-white）
   ├─ accepted 接受：bg-emerald-500 + 白 ✓（Check 9px，strokeWidth 3）
   ├─ declined 拒绝：bg-red-500 + 白 ✕（10px）
   └─ pending 未回复：bg-[var(--ui-brand-accent)]（#D49A73）+ 白 ?（9px，加粗）
```

- 召集人/创建人头像不带角标。
- 状态色只表达业务状态，不用于装饰（`UI §6`）。

### 3.8 令牌速查

| 语义 | Token 写法 | Light / Dark |
| --- | --- | --- |
| 标题文字 | `text-[var(--ui-text-title)]` | #303133 / #E5EAF3 |
| 正文文字 | `text-[var(--ui-text-body)]` | #606266 / #CFD3DC |
| 最弱文字（图标） | `text-[var(--ui-text-weak)]` | #909399 / #A3A6AD |
| 分割线 | `border-[var(--ui-border)]` | #E4E7ED / #414243 |
| hover 底色 | `bg-[var(--ui-surface-selected)]` | #EBEDF0 / #39393A |
| 辅助色（未回复角标） | `bg-[var(--ui-brand-accent)]` | #D49A73 |
| 接受 / 拒绝 | `bg-emerald-500` / `bg-red-500` | 同色 |

**禁止**在本组件新增 `#1F2329`、`#595959`、`#CDCDCD`、`#E8E8E8` 一类散值，也禁止用 `gray-*` 散值替代语义令牌（[UI_DESIGN_GUIDELINES.md](<D:\WorkBuddy_Workspace\IJX_Platform\docs\UI_DESIGN_GUIDELINES.md>#L30)、[#L157](<D:\WorkBuddy_Workspace\IJX_Platform\docs\UI_DESIGN_GUIDELINES.md>#L157)）。

### 3.9 截图实测 → 令牌映射登记

| 项 | 截图实测 | 本版采用 | 依据 / 差异说明 |
| --- | --- | --- | --- |
| 卡片宽 | 626 | **640** | `UI §5.1.6` 内容类基准 |
| 圆角 | 4 | **16（rounded-xl）** | `UI §5.1.6`；`rounded-2xl`(24) 禁用 |
| 标题 | 26 / 700 | **24 / 600** | `UI §4` 页面标题 20-24 / 600 |
| 时间 | 20 / 500 / 近黑 | **20 / 500 / --ui-text-body** | 规范将"时间"列为最弱文字 #909399；本弹框时间为核心信息，折中取正文色一档更醒目，评审可再降 |
| 正文 | 16 / 400 / #595959 | **14 / 400 / --ui-text-body** | `UI §4` 正文 14 |
| 标签 | 16 / 500 / #1F2329 | **14 / 600 / --ui-text-title** | `UI §5.1.3` 字段标签 14/600 |
| 左内边距 | 25 | **24** | 4px 基数 |
| 人员行高 | 38 | **36** | 4px 基数 |
| 字段行高 | 35 | **32** | 4px 基数 |
| 网格列距 | 115 | **116** | 4px 基数 |
| 头部高度 | 86 | **≈96-100** | 字号/行高令牌化后必然增量，验收以节奏一致为准 |
| 图标色 | #CDCDCD | **--ui-text-weak** | `UI §2` |
| 关闭色 | #8C8C8C | **--ui-text-body** | `UI §2` |
| 分隔线 | #E8E8E8 | **--ui-border** | `UI §2` |
| hover | #F2F3F5 | **--ui-surface-selected** | `UI §2` |
| 接受角标 | #17AF8B | **emerald-500** | 状态色语义化 |
| 未回复角标 | #CB9D6D | **--ui-brand-accent** | `UI §2` 辅助色 |
| 拒绝角标 | #F54A45 | **red-500** | 状态色 |
| 深色 | 方案原为"固定浅色" | **令牌自动切换** | `UI §5.1.8` |

---

## 4. 组件设计

### 4.1 文件与归属

```
src/components/calendar/CalendarEventDetailDialog.tsx
```

归属说明：虽当前仅日历页使用，但该组件后续要与会议中心「基础信息区」共用（见 §1.3），且含独立交互状态，故放 `src/components/` 并在此登记复用方向；若后续确认不共用，可按 `Agents.md` §4 L75 降级为 `Calendar.tsx` 页面底部局部组件。

### 4.2 Props

```ts
import type { CalendarEventRecord } from '../../store/meetingStore';

interface Props {
  event: CalendarEventRecord;
  onClose: () => void;
  /** 删除成功后由父级清空选中态 */
  onDeleted?: (eventId: string) => void;
}
```

### 4.3 骨架（复用 Modal，不自绘遮罩）

```tsx
import Modal from '../interaction/Modal';

<div data-requirement-id="calendar-event-detail">
  <Modal
    open
    title={event.title}
    onClose={onClose}
    widthClassName="max-w-[640px]"
    closeOnBackdrop={!confirming}
    escapeDisabled={confirming}          // ← 需给 Modal 增加该可选 prop（默认 false）
    header={<DetailHeader event={event} onEdit={onEdit} onDelete={() => setConfirming(true)} onClose={onClose} />}
    footer={detailProfile === 'leave' ? <div className="h-0" /> : undefined}
  >
    <div className="px-6 pb-10 pt-6">…正文…</div>
  </Modal>

  {confirming && (
    <Modal
      open
      title="删除日程"
      onClose={() => setConfirming(false)}
      widthClassName="max-w-[480px]"
      zIndexClassName="z-[120]"
      footer={<删除确认按钮组 />}
    >
      <div className="px-6 py-5 text-base text-[var(--ui-text-body)]">
        确认删除「{event.title}」？删除后不可恢复。
      </div>
    </Modal>
  )}

  {toast && <div className="fixed right-8 top-20 z-[130] …">{toast}</div>}
</div>
```

要点：

- 头部使用 `Modal` 的 `header` 自定义槽（`Modal.tsx` 支持），关闭按钮由自定义头部提供。
- **需要为共享 `Modal` 增加一个可选 prop `escapeDisabled?: boolean`（默认 `false`）**：确认弹框叠加时抑制外层 Esc，避免 Esc 同时关闭两层。默认值不变 → 现有调用零回归。
- 删除确认宽度 `480px`（确认类基准），主操作按钮 `bg-theme-500` 白字（**不使用红色实心**，红色仅用于状态与错误）。
- toast 层级 `z-[130]`，高于确认弹框 `z-[120]` 与外层 `z-[110]`。
- 不使用 `window.confirm`，不手写焦点陷阱。

### 4.4 子组件

```tsx
function FieldRow({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return (
    <div className="flex h-8 items-center">
      <dt className="w-[120px] shrink-0 text-base font-semibold text-[var(--ui-text-title)]">{label}</dt>
      <dd className="min-w-0 flex-1 truncate text-base text-[var(--ui-text-body)]" title={value}>{value}</dd>
    </div>
  );
}
```

类别用 `event.category`（见 §6.1），经 `detailProfileOf(event)` 归一为 `'personal' | 'meeting' | 'leave' | 'pending'` 四种渲染档；不用 `type` 推断（`type` 仍承担月格配色）。

### 4.5 键盘与滚动

- Esc / 遮罩点击 / ✕ 均由 `Modal` 统一处理；确认弹框打开时抑制外层 Esc（`escapeDisabled`）。
- body 滚动锁定由 `Modal` 处理，卸载自动恢复。

---

## 5. 交互与文案

### 5.1 时间行格式（内容保真，不改写）

| 类型 | 格式 | 示例 |
| --- | --- | --- |
| 日程 / 会议 | `M月D日(周E) HH:mm-HH:mm` | `11月25日(周三) 13:30-15:30` |
| 休假（因公外出） | `M月D日 (周E) HH:mm - HH:mm` | `11月27日 (周五) 09:00 - 13:00` |

周几取 `['周日','周一',…,'周六']`，月/日不补零；全天事件预留 `M月D日 (周E) 全天`。

### 5.2 头部操作

| 操作 | 行为 |
| --- | --- |
| 签 | 仅视觉；点击 toast「暂无签到信息」（2.2s） |
| 编辑 | `openScheduleTaskWindow({ mode: 'calendar', action: 'edit', id })` 后关闭详情；休假类无入口 |
| 删除 | 二次确认 → `removeCalendarEvent(id)` → toast「日程已删除」→ 关闭；休假类无入口 |
| 关闭 / 遮罩 / Esc | 直接关闭 |

### 5.3 回复状态映射

| response | 角标 |
| --- | --- |
| `accepted` | emerald-500 + 白 ✓ |
| `declined` | red-500 + 白 ✕ |
| `pending` | `--ui-brand-accent` + 白 ? |
| `tentative`（旧数据） | 按 `pending` 展示 |

头像/姓名不可点、无 tooltip。

### 5.4 头像来源

`getPersonAvatar(name)`（`src/data/people.ts`），按姓名种子稳定生成；不引入真实照片。

---

## 6. 数据模型与 Store

### 6.1 类型扩展

```ts
export type EventCategory =
  | 'personal' | 'meeting' | 'leave' | 'company-meeting' | 'milestone'
  | 'statutory-holiday' | 'shift-change' | 'public-calendar' | 'aoc-shift'
  | 'company-duty' | 'aircrew-shift' | 'flight-task' | 'aircrew-training' | 'shift-rest';

export const EVENT_CATEGORY_LABELS: Record<EventCategory, string> = {
  personal: '个人日程', meeting: '会议', leave: '休假', 'company-meeting': '公司会议',
  milestone: '大事件', 'statutory-holiday': '法定假日', 'shift-change': '调班',
  'public-calendar': '公共日历', 'aoc-shift': 'AOC排班日程', 'company-duty': '公司值班',
  'aircrew-shift': '空勤排班', 'flight-task': '飞行任务',
  'aircrew-training': '空勤排班训练任务', 'shift-rest': '排班休息',
};

/** 详情渲染档：本轮只实现前三档，其余归为 pending（不进详情弹框） */
export type DetailProfile = 'personal' | 'meeting' | 'leave' | 'pending';

export const DETAIL_PROFILE_BY_CATEGORY: Partial<Record<EventCategory, DetailProfile>> = {
  personal: 'personal', meeting: 'meeting', leave: 'leave',
};

/** 渲染档：本轮未接入的类别、以及旧数据未分类事件一律返回 'pending'（维持现状，不开空壳详情） */
export function detailProfileOf(event: Pick<CalendarEventRecord, 'category'>): DetailProfile {
  return event.category ? (DETAIL_PROFILE_BY_CATEGORY[event.category] ?? 'pending') : 'pending';
}

export type EventRsvpStatus = 'accepted' | 'declined' | 'pending';

export interface EventParticipant {
  name: string;
  response: EventRsvpStatus;
}

export interface CalendarEventRecord {
  id: string;
  date: string;            // YYYY-MM-DD
  title: string;
  type: 'meeting' | 'business' | 'vacation' | 'other';   // 月格配色，保持不变

  // ===== 新增，全部可选 =====
  /** 日程类别（14 类）。旧数据迁移只补 meeting→'meeting'、vacation→'leave'；其余保持 undefined */
  category?: EventCategory;
  /** 休假子类型（如 '因公外出' / '年假' / '病假'）；休假标题缺省取该值 */
  leaveType?: string;
  startTime?: string;
  endTime?: string;
  location?: string;
  meetingId?: string;
  organizer?: string;
  creator?: string;
  participants?: EventParticipant[];
  room?: string;            // 纯房号
  meetingLevel?: string;    // 部门级 / 处室级
  reminder?: string;
  repeatRule?: string;
  description?: string;
}
```

### 6.2 Store 改造

- 新增 `removeCalendarEvent(id)`；若事件带 `meetingId`，同步清理关联引用（与既有 `removeMeeting` 口径一致）。
- 持久化 key `ijx-ruyi-meeting-store-v1` → `v2`：读取旧数据只补 `type='meeting'`→`meeting`、`type='vacation'`→`leave`；`business/other` 保持 `category` 为空（仍走原编辑窗口，不出现空壳详情）。按 id 去重 merge 演示事件，不覆盖本地已有数据。
- `addCalendarEvent` 默认补 `category: 'personal'`、`creator: MAIN_USER_NAME`、`participants: [{ name: MAIN_USER_NAME, response: 'accepted' }]`。
- `type` 字段保留，只服务月格配色，不代表类别：会议 `red`、休假 `emerald`、个人日程 `slate/theme`。

### 6.3 演示数据（Mock 合规）

**姓名规则**（[Agents.md](<D:\WorkBuddy_Workspace\IJX_Platform\Agents.md>#L180-L184)）：主用户固定 `MAIN_USER_NAME`（梁吉力）；其他演示用户一律 `getDemoPerson(i)`（刘备/关羽/…），**不出现真实姓名**。原稿中的真实姓名演示名单已全部移除，改为演示姓名，不在仓库内保留任何人名清单。

```ts
import { MAIN_USER_NAME, getDemoPerson } from '../data/people';

// 接受者统一为主用户本人（同时任 organizer / creator），其余 pending
const accepted = { name: MAIN_USER_NAME, response: 'accepted' as const };
const pendingOf = (i: number) => ({ name: getDemoPerson(i), response: 'pending' as const });
```

| id | category | 标题 | 日期/时间 | 参与者 | 其他字段 |
| --- | --- | --- | --- | --- | --- |
| `calendar-demo-schedule` | `personal` | ijx开发沟通 | 2026-11-25(周三) 13:30-15:30 | 主用户 + `getDemoPerson(1..5)` = 6 位 | room 6404 / 部门级 / 提前15分钟 / 不重复 / `type: 'other'` |
| `calendar-demo-leave` | `leave` | 因公外出 | 2026-11-27(周五) 09:00-13:00 | 主用户 1 位 | `leaveType: '因公外出'` / 无需提醒 / 不重复 / `type: 'vacation'` |
| `calendar-demo-meeting` | `meeting` | ijx项目执行沟通 | 2026-10-29(周四) 13:30-16:00 | 主用户 + `getDemoPerson(1..8)` = 9 位 | room 6502 / 处室级 / 提前15分钟 / 不重复 / 描述「项目需求沟通、调研工作」/ `type: 'meeting'` |

日期星期已核对：2026-11-25 周三、2026-11-27 周五、2026-10-29 周四（ISO 计算结果一致）。

> 数量口径自动满足截图文案：6 位（1 接受 / 0 拒绝 / 5 未回复）、9 位（1 / 0 / 8）、1 位（1 / 0 / 0）。

月格定位：日历演示锚点为 2025-05，三条数据在 2026 年；验收时翻月，或由实现侧提供 `?demoEvent=<id>` 定位参数（仅用于演示定位，不入正式交互）。

---

## 7. 接入点

### 7.1 `src/pages/Calendar.tsx`

1. 新增 `const [detailEvent, setDetailEvent] = useState<CalendarEventRecord | null>(null);`
2. 月格事件点击（L346-L348）改为：从 store 取最新记录；`category === 'meeting' && meetingId` 的会议中心联动事件保留旧逻辑；`detailProfileOf(event) === 'pending'` 的类别维持现状（进编辑窗口）；**其余（个人日程 / 会议 / 休假）→ `setDetailEvent(record)`**。
3. 挂载：

```tsx
{detailEvent && (
  <CalendarEventDetailDialog
    event={detailEvent}
    onClose={() => setDetailEvent(null)}
    onDeleted={() => setDetailEvent(null)}
  />
)}
```

4. 保留 `openScheduleTaskWindow` 调用（创建按钮与编辑动作），**不破坏** `check:task-window` 契约（[verify-task-window-contract.mjs](<D:\WorkBuddy_Workspace\IJX_Platform\tools\prototype\verify-task-window-contract.mjs>#L33-L42) 要求 `Calendar.tsx` 含统一入口且不含 `bookingModalOpen`）。

### 7.2 不改动

`ScheduleTaskWindow`、`Meetings.tsx`、`MeetingDetailDialog.tsx`、全局搜索直达逻辑均不动。

---

## 8. 需求模式登记

新增功能逻辑需进需求模式，锚点放**弹框根节点**（[Agents.md](<D:\WorkBuddy_Workspace\IJX_Platform\Agents.md>#L256-L265)、[REQUIREMENT_EDITING.md](<D:\WorkBuddy_Workspace\IJX_Platform\docs\REQUIREMENT_EDITING.md>#L43-L46)）。

- 维护方式：**必须**在 `http://127.0.0.1:5173` 本机 dev 的「需求模式」界面新增，禁止手改 `docs/PROTOTYPE_REQUIREMENTS.md`；MD 与 tsx 锚点同一 commit。
- 建议条目（surface `日历 · 日程详情`，模块内序号 `1`）：

| 字段 | 内容 |
| --- | --- |
| id | `calendar-event-detail` |
| 功能需求 | 点击日历月格中的日程事件打开只读详情弹框；弹框按日程类别渲染，本轮覆盖个人日程、会议、休假三类；展示召集人/创建人/参与者回复/会议室/会议类型/提醒/周期/描述，空字段整行隐藏；休假类标题取子类型（如「因公外出」），且不提供编辑与删除入口。 |
| 业务规则 | ① 参与者计数含召集人与创建人本人，接受/拒绝/未回复与头像角标一致；② 删除日程需二次确认，确认后同步移除月格事件与关联数据；③ 编辑入口进入既有日程编辑子窗口，不在弹框内改表单；④ 头部「签」本期仅占位，无签到数据。 |
| 锚点 | `data-requirement-id="calendar-event-detail"` 绑定弹框根节点（弹框打开期间常驻） |

> 若产品确认「会议中心会议」也从该弹框进入，再补条目并调整 §7.1 判定；本轮不扩。

---

## 9. 实施与验证流程（Harness §11）

### 9.1 开工前置

1. `git fetch` / `git log -1` / `git status`，确认无他人未提交改动；同一批文件同一时间只允许一个 agent 改（[Agents.md](<D:\WorkBuddy_Workspace\IJX_Platform\Agents.md>#L19-L23)）。
2. 改动文件清单先报给用户确认（本方案即清单）。
3. 不批量替换、不格式化整文件、不顺手重构无关文件。

### 9.2 实现后必须运行

```bash
npm.cmd run build          # 最低要求
npm run check              # 类型 / 构建 / 路由契约 / 页面冒烟 / 任务窗口契约
npm run check:e2e          # 改动日历交互后跑浏览器专项（含 task-window:browser、req-mode）
```

### 9.3 视觉验收

- `npm run preview`（`tools/preview/preview.mjs ensure`，127.0.0.1:5173），沿用已有进程，不重复起服务。
- 回复中给出：预览地址、功能路由 `/pc_client/calendar`、重点验收点、`preview.mjs` 打印的端口/目录/启动时间作为"跑的是最新代码"依据。
- 源码改动不需要重启，刷新即可（HMR）。

### 9.4 产物不落库（[Agents.md](<D:\WorkBuddy_Workspace\IJX_Platform\Agents.md>#L240-L244)）

- 默认不截图；确需比对时写 `%TEMP%\ijx-work\`，回复内内联说明，用完即删。
- 分析脚本、日志一律 `%TEMP%\ijx-work\`，不落仓库。
- 参考图归档在 `docs/assets/calendar-detail/` 属文档素材（与既有 `contacts-ref-*.png` 同类），不是验收截图。

### 9.5 提交

- 未获用户明确批准不 `commit` / `pull` / `push`。
- 推送前 `git status` 检查无关改动；需求模式变更的 MD + tsx 一起提交。

---

## 10. 实施步骤

1. **数据层**：`CalendarEventRecord` 扩字段；`removeCalendarEvent`；v2 迁移；三条合规演示数据。
2. **Modal 扩展**：为 `src/components/interaction/Modal.tsx` 增加可选 `escapeDisabled?: boolean`（默认 `false`，零回归）。
3. **组件**：`src/components/calendar/CalendarEventDetailDialog.tsx`（内联 `DetailHeader / FieldRow / PersonRow / EventPerson / DeleteConfirm`）。
4. **接入**：`Calendar.tsx` 点击逻辑 + 挂载。
5. **需求模式**：本机编辑器新增条目 + 绑定根锚点。
6. **验证**：§9.2 三条命令 + 预览交付。

## 11. 验收清单

**结构/信息（对照参考图）**

- [ ] 个人日程 / 会议 / 休假三类字段集合正确：召集人仅在个人日程与会议；会议室与会议类型仅个人日程与会议；提醒标签按类别为「会议提醒 / 提醒」；描述仅会议；休假底部有空操作条。
- [ ] 「外出」只作为休假子类型（`leaveType`）出现，代码中不存在独立的「外出」类别；休假标题取 `leaveType` 而非写死。
- [ ] 空字段整行隐藏，不出现 `--` 占位。
- [ ] 参与者计数含召集人/创建人本人，文案逐字为「共计N位 （X人接受， Y人拒绝， Z人未回复）」。
- [ ] 时间行两种格式与参考一致（括号与连字符的空格差异）。
- [ ] 头像 3 列网格、行距 2px、角标右下叠放、召集人/创建人头像无角标。

**令牌与规范**

- [ ] 宽度 640px、`rounded-xl`、`Modal` 默认遮罩 `black/45`。
- [ ] 标题 24/600、时间 20/500、正文与标签 14（标签 600）。
- [ ] 颜色只用 `var(--ui-*)` 与 `emerald-500/red-500/--ui-brand-accent`；无 `#1F2329/#595959/#CDCDCD/#E8E8E8` 散值，无 `gray-*` 散值替代令牌。
- [ ] 深色模式切换后文字对比与分割线可辨识；不另造间距/圆角。
- [ ] 删除确认弹框 480px、主操作 `bg-theme-500` 白字（非红色实心）。
- [ ] toast 层级高于确认与外层弹框（`z-130`）。
- [ ] Esc / 遮罩 / ✕ 均可关闭；确认弹框打开时 Esc 只关确认层。
- [ ] 焦点进入弹框、Tab 不逃逸（由共享 `Modal` 保证）。

**功能**

- [ ] 点击月格日程 → 打开详情；编辑 → 进入 `/pc_client/calendar/events/:eventId/edit` 子窗口；删除 → 二次确认 → 月格同步移除。
- [ ] 休假无编辑/删除入口。
- [ ] `npm run check` 全绿（含 `check:task-window`）。
- [ ] 需求模式条目在 dev 可见、锚点可定位；生产只读且无维护入口。
- [ ] 预览地址已交付并注明"跑的是本次代码"依据。
