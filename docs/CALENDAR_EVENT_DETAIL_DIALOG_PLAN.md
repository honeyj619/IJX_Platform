# 日程详情弹框（日程 / 会议 / 外出）一比一还原开发方案

> 目标：按飞书客户端实测截图，在原型项目中新增统一的**日程详情只读弹框**，覆盖日历页点击事件后当前直接打开编辑窗口（`ScheduleTaskWindow`）的交互。三种事件类型共用一套容器与字段渲染规则，仅字段集合、头部操作区不同。
>
> 参考图已归档到项目 `docs/assets/calendar-detail/`，可直接对照：
>
> | 类型 | 参考图 |
> | --- | --- |
> | 日程 | `docs/assets/calendar-detail/schedule-626.png` |
> | 外出 | `docs/assets/calendar-detail/outing-626.png` |
> | 会议 | `docs/assets/calendar-detail/meeting-626.png` |
>
> 所有尺寸均为对三张 1:1 截图的像素实测值（截图卡片宽均为 626px），可直接作为 Tailwind arbitrary value 落地。

---

## 1. 现状与替换范围

### 1.1 现状

- 日历页 `src/pages/Calendar.tsx` 月格中的事件点击后（约 L341-L353），直接调用 `openScheduleTaskWindow(...)` 打开**编辑态任务窗口**（独立路由 `/pc_client/calendar/events/:eventId/edit`），没有"先看详情、再决定编辑"的只读弹框。
- `src/components/MeetingDetailDialog.tsx` 是会议中心列表（`src/pages/Meetings.tsx`）使用的富详情弹框（含签到、参会统计、录制、RTC 等业务模块），样式与本方案参考图完全不同。
- 数据层 `CalendarEventRecord`（`src/store/meetingStore.ts` L17-L26）只有 `id/date/title/type/startTime/endTime/location/meetingId`，不具备详情弹框所需的召集人、创建人、参与者回复、会议类型、提醒、周期、描述等字段。

### 1.2 本期范围

1. 新增 `CalendarEventDetailDialog` 组件（三类型统一渲染）。
2. 日历页事件点击改为打开本弹框；编辑动作改由弹框头部铅笔图标进入原编辑任务窗口。
3. 扩展 `CalendarEventRecord` 数据模型 + store 新增删除 action + localStorage 版本迁移。
4. 灌入三条对照演示数据（ijx开发沟通 / 因公外出 / ijx项目执行沟通）。

### 1.3 不在本期范围

- `MeetingDetailDialog`（会议中心）保持不动，它承载签到/录制/RTC 等会议中心专属模块；后续可在本组件基础上把"基础信息区"抽为共享子组件再合并。
- 弹框内"签（签到入口）"图标本期只做视觉与 hover，不接业务。
- 暗色主题：参考图为浅色客户端，本弹框**固定浅色渲染**（不走 `dark:` 变量），与真实客户端一致。

---

## 2. 三种类型的字段与差异

字段按从上到下顺序定义；**值为空的字段整行隐藏**（不占位、不显示 `--`）。

| 区块 / 字段 | 日程 | 会议 | 外出 |
| --- | :---: | :---: | :---: |
| 头部标题（事件标题） | ✅ `ijx开发沟通` | ✅ `ijx项目执行沟通` | ✅ 固定为 `因公外出` |
| 头部时间行 | ✅ | ✅ | ✅（格式不同，见 §5.1） |
| 头部操作图标：签 / 编辑 / 删除 / 关闭 | ✅ | ✅ | 仅**关闭** |
| 召集人（头像+姓名） | ✅ | ✅ | — |
| 创建人（头像+姓名） | ✅ | ✅ | ✅（首行） |
| 参与者汇总 + 头像网格 | ✅ | ✅ | ✅ |
| 会议室（纯房号，不带"会议室"后缀） | ✅ `6404` | ✅ `6502` | — |
| 会议类型（部门级 / 处室级） | ✅ `部门级` | ✅ `处室级` | — |
| 提醒 | ✅ 标签「会议提醒」`提前15分钟` | ✅ 标签「会议提醒」`提前15分钟` | ✅ 标签「提醒」`无需提醒` |
| 周期 | ✅ `不重复` | ✅ `不重复` | ✅ `不重复` |
| 描述（可换行长文本） | — | ✅ `供应商项目需求沟通、调研工作` | — |
| 底部空操作条（1px 分隔线 + 20px 空白） | — | — | ✅（实测存在） |

参与者汇总文案（全角括号、全角逗号 + 空格，逐字一致）：

```
共计6位 （1人接受， 0人拒绝， 5人未回复）
```

- 人数**包含召集人本人**（截图中接受 1 人即召集人「梁劼」）。
- 顺序固定：接受 → 拒绝 → 未回复。本期演示数据拒绝均为 0；`declined` 红色角标规则仍需实现（§5.3）。

---

## 3. 视觉规范（像素实测）

### 3.1 遮罩与卡片

| 项 | 值 |
| --- | --- |
| 遮罩 | `rgba(0, 0, 0, 0.45)`（实测遮罩灰 #8C8C8C ≈ 黑 45% 压白），铺满 `fixed inset-0`，点击遮罩关闭 |
| 卡片宽度 | **固定 626px**，不随视口缩放 |
| 卡片高度 | 自适应内容；上限 `max-height: calc(100vh - 64px)`，超出时仅正文区滚动，头部固定 |
| 卡片定位 | 遮罩内水平、垂直居中 |
| 背景 | `#FFFFFF` |
| 圆角 | **4px**（实测 3~4px，含抗锯齿；取 4px） |
| 阴影 | `0 8px 32px rgba(31, 35, 41, 0.16)`（截图边缘仅轻微压暗，取飞书标准弹层阴影，落地后可微调） |
| 边框 | 无 |
| 字体 | 系统默认栈（PingFang SC / Microsoft YaHei），与全站一致 |

### 3.2 头部（固定高 86px）

坐标以卡片左上角为 (0,0)：

```
┌──────────────────────────────────────────────────────────────┐ 0
│  ijx开发沟通                              ⓢ签  ✎  🗑   ✕     │  y≈19 标题
│  11月25日(周三) 13:30-15:30                                   │  y≈53 时间
├──────────────────────────────────────────────────────────────┤ 86 (1px #E8E8E8)
```

| 元素 | 规格 |
| --- | --- |
| 左内边距 | **25px**（标题/时间 x=25，与正文标签列对齐） |
| 标题 | `26px / 34px / 700 / #1F2329`；超长 `nowrap + ellipsis`，`title` 挂全文 |
| 标题距顶 | 19px |
| 时间行 | `20px / 28px / 500 / #1F2329`；与标题间距 14px（标题底→时间顶） |
| 头部分隔线 | 时间行底距分隔线 19px；线 `1px #E8E8E8`，左右通栏（无内边距） |
| 操作图标 | 位于头部右上半部；签/编辑/删除颜色 **`#CDCDCD`**，关闭 ✕ 为 **`#8C8C8C`** |
| 图标热区 | 32×32px，透明底；hover 背景 `#F2F3F5`、圆角 6px，图标 hover 变 `#646A73` |
| 图标间距 | 相邻热区中心间距 40px（热区 32 + gap 8） |
| 右内边距 | 20px（✕ 右缘距卡片边 19px） |

四个操作位（从右往左）：

| 位置 | 图标 | 尺寸/字形 | 日程/会议 | 外出 |
| --- | --- | --- | :---: | :---: |
| 最右 | 关闭 ✕ | lucide `X` 18px，stroke-width 1.75，`#8C8C8C` | ✅ | ✅ |
| 右 2 | 删除 | lucide `Trash2` 16px，`#CDCDCD` | ✅ | — |
| 右 3 | 编辑 | lucide `Pencil` 16px，`#CDCDCD` | ✅ | — |
| 右 4 | 签到 | **20px 圆形线框**（1.5px 描边）+ 居中「签」字（10px），`#CDCDCD` | ✅ | — |

「签」用纯 CSS/文本绘制即可，不引图标：

```tsx
<span className="flex h-5 w-5 items-center justify-center rounded-full border-[1.5px] border-[#CDCDCD] text-[10px] leading-none text-[#CDCDCD]">签</span>
```

### 3.3 正文布局栅格（三类型共用）

- 正文左右内边距 **25px**。
- 每行 = **标签列 + 内容列** 两列结构：
  - 标签列：宽 **120px**（实测内容列起点 x=144 ≈ 25+120-1；最长标签「会议提醒/会议类型」4 个 16px 字仅 64px，留白充足）。
  - 标签：`16px / 24px / 500 / #1F2329`。
  - 内容：`16px / 24px / 400 / #595959`。
- 人员行（召集人 / 创建人）行高 **38px**，相邻行步距 38px，垂直居中。
- 普通字段行（会议室 / 会议类型 / 提醒 / 周期）行高 **35px**，步距 35px，垂直居中。
- 字段行间**无分隔线、无底色**，仅靠行距区分。
- 「参与者」为唯一复合行：标签与汇总文案同一行（基线对齐），头像网格挂在下方。

实测纵向节奏（以分隔线 y=86 为正文 0 点）：

| 元素 | 正文内 y（中心） |
| --- | --- |
| 召集人行 | 46（头像顶 25） |
| 创建人行 | 84 |
| 参与者行（汇总文案） | 122 |
| 头像网格第 1 行 | 168 |
| 头像网格第 2 行 | 206（行距 38） |
| 会议室行 | 254（距网格底 30px） |
| 会议类型行 | 289（步距 35） |
| 会议提醒行 | 324 |
| 周期行 | 359 |
| 描述行（会议） | 429 |

外出类型节奏（分隔线 y=86 为 0）：创建人 36 → 参与者 74 → 头像（单行）120 → 提醒 168 → 周期 203，间距规则相同（人员行 38、网格→字段 30、字段行 35）。

### 3.4 人员行（召集人 / 创建人）

```
[标签列 120]  (●36px 头像)  10px  梁劼
```

- 头像：36×36px 圆形，`object-cover`；**无角标**。
- 姓名：`16px #595959`，距头像 10px（实测姓名 x=181 ≈ 头像右缘 171+10）。

### 3.5 参与者头像网格

- 汇总文案：`16px #595959`，位于内容列顶部。
- 汇总文案底 → 头像网格顶：**29px**。
- 网格：**3 列定宽，每列 115px**；行步距 38px（头像 36px + 2px 呼吸）。
  - 实测三列头像中心 x = 158 / 273 / 388（列距 115）。
- 单元 = 头像 + 姓名横排：头像 36px，姓名 `16px #595959`，角标外缘距姓名约 6px。
- 超过 9 人（3 行）时随正文区滚动，不做"展开/收起"（截图 9 人一屏铺满，无折叠入口）。

### 3.6 区块间距与底部

- 正文顶部内边距 **25px**。
- 创建人行底 → 参与者汇总文案顶：**21px**。
- 参与者网格底 → 首个字段行顶：**30px**。
- 描述为多行文本时：`16px / 26px #595959`，`word-break: break-word`，与标签顶部对齐（`items-start`，行内留 6px 上下余量）。
- 日程 / 会议：正文底部留白 **42px**，无分隔线（实测最后字段行底到卡片边 42px）。
- 外出：最后字段行底 43px 处有一条 **1px `#E8E8E8` 通栏分隔线**，线下保留 **20px 空白操作条**（本期不渲染按钮，仅为 1:1 占位）。

### 3.7 头像与回复角标

```
头像 36×36 圆形
└─ 角标：绝对定位 right: -2px; bottom: -2px
   16×16 圆形，2px 白色描边（box-shadow: 0 0 0 2px #fff 实现）
   ├─ accepted 接受：底 #17AF8B，白色 ✓（lucide Check，9px，stroke-width 3）
   ├─ declined 拒绝：底 #F54A45，白色 ✕（10px；截图未出现，按飞书规则补）
   └─ pending 未回复：底 #CB9D6D，白色「?」（9px，加粗）
```

实测色值：绿 `rgb(23,175,139)` = **#17AF8B**；未回复黄褐色 `rgb(203,157,109)` = **#CB9D6D**。
召集人/创建人行的头像**不带角标**（与截图一致）。

### 3.8 颜色与字号速查

| Token | 值 | 用途 |
| --- | --- | --- |
| text-title | `#1F2329` | 标题、时间、标签（实测字形接近纯黑，按飞书文字令牌取 #1F2329） |
| text-body | `#595959` | 姓名、字段值、汇总文案、描述 |
| icon-disabled | `#CDCDCD` | 签 / 编辑 / 删除 |
| icon-close | `#8C8C8C` | 关闭 ✕ |
| line | `#E8E8E8` | 头部分隔线、外出底部分隔线 |
| hover-bg | `#F2F3F5` | 图标热区 hover |
| hover-icon | `#646A73` | 图标 hover |
| rsvp-ok | `#17AF8B` | 接受角标 |
| rsvp-wait | `#CB9D6D` | 未回复角标 |
| rsvp-no | `#F54A45` | 拒绝角标（推断） |
| 标题字 | 26px / 行高 34 / 700 | |
| 时间字 | 20px / 行高 28 / 500 | |
| 正文字 | 16px / 行高 24 / 400（标签 500） | |

---

## 4. 组件结构设计

### 4.1 文件

```
src/components/calendar/
└── CalendarEventDetailDialog.tsx   # 弹框容器 + 三类型字段编排（子件同文件内联）
```

### 4.2 Props

```ts
import type { CalendarEventRecord } from '../../store/meetingStore';

interface Props {
  event: CalendarEventRecord;        // 已含详情字段（见 §6）
  onClose: () => void;
  /** 删除成功后由父级移除选中态；删除二次确认在弹框内完成 */
  onDeleted?: (eventId: string) => void;
}
```

### 4.3 弹框骨架（可直接落地的 JSX 结构）

```tsx
<div
  className="fixed inset-0 z-[80] flex items-center justify-center bg-black/45"
  onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
>
  <div className="flex max-h-[calc(100vh-64px)] w-[626px] flex-col overflow-hidden rounded-[4px] bg-white shadow-[0_8px_32px_rgba(31,35,41,0.16)]">
    {/* 头部：固定 86px */}
    <div className="relative h-[86px] shrink-0 px-[25px]">
      <div className="pt-[19px] pr-[160px]">
        <h2 className="truncate text-[26px] font-bold leading-[34px] text-[#1F2329]" title={event.title}>
          {event.title}
        </h2>
        <p className="mt-[14px] text-[20px] font-medium leading-[28px] text-[#1F2329]">{timeText}</p>
      </div>
      {/* 操作区：右内边距 20px，中心位于头部上半部 */}
      <div className="absolute right-[20px] top-[22px] flex items-center gap-2">
        {kind !== 'outing' && (<IconBtn title="签到">{签圈}</IconBtn>)}
        {kind !== 'outing' && (<IconBtn title="编辑" onClick={onEdit}><Pencil size={16} /></IconBtn>)}
        {kind !== 'outing' && (<IconBtn title="删除" onClick={() => setConfirm(true)}><Trash2 size={16} /></IconBtn>)}
        <IconBtn title="关闭" tone="close" onClick={onClose}><X size={18} strokeWidth={1.75} /></IconBtn>
      </div>
      {/* 通栏分隔线 */}
      <div className="absolute inset-x-0 bottom-0 h-px bg-[#E8E8E8]" />
    </div>

    {/* 正文：唯一滚动区 */}
    <div className="min-h-0 flex-1 overflow-y-auto px-[25px] pb-[42px] pt-[25px]">
      {/* 人员行（召集人 / 创建人） */}
      {kind !== 'outing' && <PersonRow label="召集人" name={event.organizer} />}
      <PersonRow label="创建人" name={event.creator ?? event.organizer} />

      {/* 参与者复合行 */}
      <div className="mt-[21px] flex items-start">
        <div className="w-[120px] shrink-0 text-[16px] font-medium leading-[24px] text-[#1F2329]">参与者</div>
        <div className="min-w-0 flex-1">
          <p className="text-[16px] leading-[24px] text-[#595959]">{summaryText}</p>
          <div className="mt-[29px] grid grid-cols-[115px_115px_115px] gap-y-[2px]">
            {event.participants.map((p) => (
              <EventPerson key={p.name} name={p.name} response={p.response} />
            ))}
          </div>
        </div>
      </div>

      {/* 字段行 */}
      <dl className="mt-[30px]">
        {kind !== 'outing' && <FieldRow label="会议室" value={event.room} />}
        {kind !== 'outing' && <FieldRow label="会议类型" value={event.meetingLevel} />}
        <FieldRow label={kind === 'outing' ? '提醒' : '会议提醒'} value={event.reminder} />
        <FieldRow label="周期" value={event.repeatRule ?? '不重复'} />
        {kind === 'meeting' && event.description && (
          <div className="flex items-start py-[6px]">
            <dt className="w-[120px] shrink-0 text-[16px] font-medium leading-[24px] text-[#1F2329]">描述</dt>
            <dd className="min-w-0 flex-1 whitespace-pre-wrap break-words text-[16px] leading-[26px] text-[#595959]">{event.description}</dd>
          </div>
        )}
      </dl>
    </div>

    {/* 外出专用：空操作条 */}
    {kind === 'outing' && (
      <div className="h-[20px] shrink-0 border-t border-[#E8E8E8]" />
    )}
  </div>

  {confirm && <DeleteConfirm ... />}
</div>
```

子组件要点：

```tsx
function FieldRow({ label, value }: { label: string; value?: string }) {
  if (!value) return null;                 // 空值整行隐藏
  return (
    <div className="flex h-[35px] items-center">
      <dt className="w-[120px] shrink-0 text-[16px] font-medium leading-[24px] text-[#1F2329]">{label}</dt>
      <dd className="min-w-0 flex-1 truncate text-[16px] leading-[24px] text-[#595959]" title={value}>{value}</dd>
    </div>
  );
}

function PersonRow({ label, name }) {       // 召集人 / 创建人：38px 行、无角标
  return (
    <div className="flex h-[38px] items-center">
      <div className="w-[120px] shrink-0 ...">{label}</div>
      <div className="flex items-center">
        <img src={avatarOf(name)} className="h-9 w-9 rounded-full object-cover" />
        <span className="ml-[10px] text-[16px] text-[#595959]">{name}</span>
      </div>
    </div>
  );
}
```

事件类型判定：用 `event.kind`（新增字段，`'schedule' | 'meeting' | 'outing'`），不要用 `type` 推断（`type` 仍承担月格配色职责）。

### 4.4 键盘、滚动与层级

- `Esc` 关闭：删除确认打开时 Esc 先关确认（沿用 `MeetingDetailDialog` 的层级处理写法）。
- 层级：弹框 `z-[80]`，删除确认 `z-[90]`，toast `z-[95]`，与 `MeetingDetailDialog` 一致。
- 挂载时 `document.body.style.overflow = 'hidden'`，卸载恢复，防止正文滚动穿透。

---

## 5. 交互与文案规则

### 5.1 时间行格式（逐字符照截图）

| 类型 | 格式 | 示例 |
| --- | --- | --- |
| 日程 / 会议 | `M月D日(周E) HH:mm-HH:mm`（半角括号无空格、连字符两侧无空格） | `11月25日(周三) 13:30-15:30` |
| 外出 | `M月D日 (周E) HH:mm - HH:mm`（括号前、连字符两侧都有空格） | `11月27日 (周五) 09:00 - 13:00` |

周几映射 `['周日','周一',…,'周六']`，月/日不补零。全天事件（本期无演示数据）按 `M月D日 (周E) 全天` 预留。

### 5.2 头部操作

- **签（签到）**：仅视觉；点击 toast「暂无签到信息」（复用现有 toast 样式，2.2s 消失）。
- **编辑（铅笔）**：调用现有 `openScheduleTaskWindow({ mode: 'calendar', action: 'edit', id: event.id })`，并关闭详情弹框。外出无此入口。
- **删除（垃圾桶）**：弹出与 `MeetingDetailDialog` 同款二次确认小弹框（宽 420px，文案：`确认删除「{标题}」？删除后不可恢复。`），确认后调 store 的 `removeCalendarEvent(id)` → toast「日程已删除」→ 关闭弹框。外出无此入口。
- **关闭（✕）/ 遮罩 / Esc**：直接关闭，不刷新数据。

### 5.3 参与者回复状态

| response | 角标底 | 字形 |
| --- | --- | --- |
| `accepted` | `#17AF8B` | 白色 ✓ |
| `declined` | `#F54A45` | 白色 ✕ |
| `pending` | `#CB9D6D` | 白色 ? |
| `tentative`（兼容旧数据） | `#CB9D6D` | 白色 ?（按未回复展示） |

头像/姓名本期不可点（无 tooltip、无跳转）。

### 5.4 头像来源

- 演示人员（何良、梁劼、罗小磊、孙泽腾、徐保成、薛凡、林博、秦小明、张星）继续走 `getPersonAvatar(name)`（dicebear 按姓名种子生成，刷新稳定）；截图中的真人照片仅作视觉参照，无需还原具体人像。
- 这些姓名不在 `THREE_KINGDOMS_NAMES` 中，当前会回退到 0 号色板；可选优化：在 `src/data/people.ts` 为演示姓名补稳定种子色。

---

## 6. 数据模型与 Store 改造

### 6.1 扩展类型（`src/store/meetingStore.ts`）

```ts
export type EventDetailKind = 'schedule' | 'meeting' | 'outing';
export type EventRsvpStatus = 'accepted' | 'declined' | 'pending';

export interface EventParticipant {
  name: string;
  response: EventRsvpStatus;
  avatarUrl?: string;
}

export interface CalendarEventRecord {
  id: string;
  date: string;            // YYYY-MM-DD
  title: string;
  /** 月格配色/归类用途保持不变 */
  type: 'meeting' | 'business' | 'vacation' | 'other';

  // ===== 新增（均为可选，保证旧数据与既有创建流程不破） =====
  kind?: EventDetailKind;          // 缺省兜底：type==='meeting'→meeting，'business'→outing，其余→schedule
  startTime?: string;
  endTime?: string;
  location?: string;
  meetingId?: string;

  organizer?: string;              // 召集人
  creator?: string;                // 创建人（缺省展示 organizer）
  participants?: EventParticipant[];
  room?: string;                   // 会议室，纯房号，如 "6404"
  meetingLevel?: string;           // 会议类型，如 "部门级" / "处室级"
  reminder?: string;               // 提前15分钟 / 无需提醒
  repeatRule?: string;             // 不重复
  description?: string;
}
```

### 6.2 Store action 与迁移

- 新增 `removeCalendarEvent: (id: string) => void`（参照 `updateCalendarEvent` 的 persist 写法，L488 附近）。
- 持久化 key 由 `ijx-ruyi-meeting-store-v1` 升到 **`ijx-ruyi-meeting-store-v2`**：读取旧版数据时补 `kind` 兜底，并按 id 去重 merge 三条新演示事件，避免覆盖本地已建数据。
- `addCalendarEvent`（L427 附近）生成的新事件默认补 `kind: 'schedule'`、`creator: MAIN_USER_NAME`、`participants: [{ name: MAIN_USER_NAME, response: 'accepted' }]`，使创建后立刻能打开新弹框。

### 6.3 三条演示事件（与截图同文案、同日期星期）

截图日期经日历核对均为 2026 年（2026-11-25 周三、2026-11-27 周五、2026-10-29 周四），与演示环境当前时间一致：

```ts
const demoEventPeople = {
  schedule: ['何良','梁劼','罗小磊','孙泽腾','徐保成','薛凡'],                    // 6 位
  meeting:  ['何良','梁劼','林博','罗小磊','秦小明','孙泽腾','徐保成','薛凡','张星'], // 9 位
  outing:   ['梁劼'],
};
// 接受者统一为「梁劼」（同时任 organizer / creator），其余 pending
```

| id | kind | 标题 | 时间 | 其他字段 |
| --- | --- | --- | --- | --- |
| `calendar-demo-schedule` | schedule | ijx开发沟通 | 2026-11-25 13:30-15:30 | room 6404 / 部门级 / 提前15分钟 / 不重复 |
| `calendar-demo-outing` | outing | 因公外出 | 2026-11-27 09:00-13:00 | type `business` / 无需提醒 / 不重复 |
| `calendar-demo-meeting` | meeting | ijx项目执行沟通 | 2026-10-29 13:30-16:00 | room 6502 / 处室级 / 提前15分钟 / 不重复 / 描述「供应商项目需求沟通、调研工作」 |

月格定位：日历页演示锚点是 2025-05，三条数据在 2026 年。为方便验收，建议加仅开发期生效的 query 参数（如 `?demoEvent=calendar-demo-schedule` 自动切到事件所在月份），或验收时手动翻月；不改锚点日期，避免影响既有演示脚本。

---

## 7. 接入点改造

### 7.1 `src/pages/Calendar.tsx`

1. 新增状态：`const [detailEvent, setDetailEvent] = useState<CalendarEventRecord | null>(null);`
2. 月格事件块 `onClick`（L346-L348）改为：
   - 从 store 取最新事件记录（`calendarEvents.find(e => e.id === event.id)`）；
   - `record.kind === 'meeting' && record.meetingId` 的会议中心联动事件保留旧逻辑（开任务窗口/会议详情）；
   - **其余纯日历事件 → `setDetailEvent(record)`**。
3. JSX 末尾挂：
   ```tsx
   {detailEvent && (
     <CalendarEventDetailDialog
       event={detailEvent}
       onClose={() => setDetailEvent(null)}
       onDeleted={() => setDetailEvent(null)}
     />
   )}
   ```
4. 删除事件后清选中态，月格因 zustand 订阅自动刷新。

### 7.2 不改动

- `ScheduleTaskWindow`（创建/编辑表单）维持现状，仅作为弹框「编辑」动作的跳转目标。
- `Meetings.tsx` + `MeetingDetailDialog.tsx` 不动。
- 全局搜索直达日历的 `highlightedEventId` 逻辑不动（可选：把高亮事件的点击也接到新弹框，复用同一 handler）。

---

## 8. 实施步骤

1. **数据层**：扩展 `CalendarEventRecord`；store 加 `removeCalendarEvent`、key 升 v2 + 迁移；灌三条演示事件与参与者。
2. **组件**：新建 `src/components/calendar/CalendarEventDetailDialog.tsx`（内联 `FieldRow / PersonRow / EventPerson / IconBtn / DeleteConfirm`）。
3. **接入**：改 `Calendar.tsx` 点击逻辑，挂载弹框。
4. **联调**：编辑跳转、删除、Esc/遮罩关闭、body 滚动锁定、toast。
5. **自测**：`npm run check:build` 通过；参照项目已有 `.tmp-preview/shot-*.cjs` 模式补一个详情弹框截图脚本做叠图验收。

## 9. 像素级验收清单

在 1440×900、DPR 100% 下截图，与 `docs/assets/calendar-detail/*.png` 叠图比对：

- [ ] 卡片宽 626px、圆角 4px、遮罩 rgba(0,0,0,.45) 居中。
- [ ] 头部高 86px；标题 26px 粗体、时间 20px medium，左缘距卡边 25px；通栏 1px #E8E8E8 分隔线。
- [ ] 日程/会议头部依次为 签圈(20px)/铅笔(16px)/垃圾桶(16px)/✕(18px)，前三 #CDCDCD、✕ #8C8C8C，热区 32px、gap 8px，右缘 20px；外出仅 ✕。
- [ ] 标签列 x=25、宽 120px；内容列起点 x=144；标签 #1F2329 500，值/姓名 #595959，均 16px。
- [ ] 召集人/创建人行高 38px、步距 38px；头像 36px 无角标；姓名距头像 10px。
- [ ] 参与者汇总文案逐字一致（全角括号、逗号后空格、人数含召集人）。
- [ ] 头像网格 3 列、列距 115px、行距 38px；角标 16px 位于右下 (-2,-2)，接受 #17AF8B 白✓、未回复 #CB9D6D 白?、2px 白描边。
- [ ] 网格底到「会议室」行 30px；字段行高/步距 35px；字段间无横线。
- [ ] 会议类型日程「部门级」、会议「处室级」；外出字段仅 创建人 / 参与者 / 提醒(无需提醒) / 周期。
- [ ] 会议弹框描述文案一致，#595959、16/26。
- [ ] 外出底部 1px #E8E8E8 线 + 20px 空白条；日程/会议底部 42px 留白无线。
- [ ] 时间串两种格式分别与截图一致（括号空格、连字符空格差异）。
- [ ] 编辑跳原表单窗口；删除有二次确认且月格同步移除；Esc/遮罩/✕ 均可关闭。
