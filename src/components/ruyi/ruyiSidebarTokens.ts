/**
 * V7.2：如意空间双导航栏共享令牌（对话导航栏 RuyiConversationSidebar 与成果导航栏 RuyiResultSidebar
 * 必须使用同一套类，禁止各自手写第二份——docs/UI_DESIGN_GUIDELINES.md §2/§4、「视图切换与成果导航栏」节）。
 */

/** 区块标题（智能体调用 / 历史对话 / 最近记录统一）：12px/600 最弱文字 */
export const ruyiSectionTitleClass = "text-xs font-semibold text-[var(--ui-text-weak)]";

/** 次级面板基础样式：8px 圆角 + 语义边框 + 工作面底色 */
export const ruyiPanelBorderClass = "border border-[var(--ui-border)] bg-[var(--ui-surface-card)]";

/** 搜索框（两栏同规格）：8px 圆角、#F5F7FA 底、聚焦品牌色描边（§5） */
export const ruyiSearchInputClass =
  "w-full rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-page)] py-1.5 pr-3 text-xs text-[var(--ui-text-body)] outline-none transition-colors placeholder:text-[var(--ui-text-weak)] focus:border-theme-300 focus:bg-[var(--ui-surface-card)]";
