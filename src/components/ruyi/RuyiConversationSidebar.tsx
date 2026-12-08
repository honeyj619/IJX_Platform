import { useEffect, useMemo, useRef, useState } from "react";
import type { RuyiConversation, RuyiCapability } from "../../types/ruyi";
import type { RuyiAgent } from "../../data/ruyiCapabilities";
import { FIXED_SYSTEM_CONVERSATION_ID } from "../../data/ruyiDemoScenarios";
import RuyiDemoUserSwitcher from "./RuyiDemoUserSwitcher";
import { Sparkles, Search, FileText, PresentationIcon, Target, Languages, MonitorCog, Bot, Plus, Pencil, Trash2, X, Inbox } from "lucide-react";
import RuyiConversationDialogs from "./RuyiConversationDialogs";
import RuyiAgentIcon from "./RuyiAgentIcon";
import { ruyiSectionTitleClass as sectionTitleClass, ruyiPanelBorderClass as panelBorderClass, ruyiSearchInputClass } from "./ruyiSidebarTokens";

/**
 * 如意空间视图导航栏（对话视图）——主工作面内部侧栏，§3.4 两块布局：与内容区用分割线衔接
 *
 * V7.2 视图切换构成（同工作门户 Enterprise）：切换 tab 位于主区顶部工具栏（独立于内容区之外），
 * 本栏只承载对话视图能力（新对话/智能体调用/入口/搜索/历史对话）；AI 成果视图有独立导航栏
 * （RuyiResultSidebar，布局设计规范与本栏一致）。
 *
 * 视觉令牌统一（docs/UI_DESIGN_GUIDELINES.md §2/§4，全侧栏只用以下语义类，禁止 Tailwind gray-* 散值）：
 * - 文字：标题 var(--ui-text-title) / 正文 var(--ui-text-body) / 最弱 var(--ui-text-weak)
 * - 边框：var(--ui-border)；悬浮与次要底色：var(--ui-surface-selected) / var(--ui-surface-page)
 * - 品牌选中态：theme-50/600/700（背景+文字同时变化，§6）；品牌辅助色 #D49A73 仅用于智能体徽标弱强调
 * - 侧栏属于工作面的一部分：不加大面积阴影（仅移动端抽屉保留），深色由 --ui-* 变量自动切换
 * - 字号：区块标题 12px/600、正文 12px、辅助 11px（最小 11px，不使用 10px）
 */

interface SidebarResultSummary {
  byConversation: Record<string, number>;
}

interface RuyiConversationSidebarProps {
  /** 仅 user-isolation 演示显示用户切换器 */
  showDemoUserSwitcher?: boolean;
  conversations: RuyiConversation[];
  capabilities: RuyiCapability[];
  /** 可调用智能体（如意助手 / iKnow / 人力小福 / IT服务助手） */
  agents: RuyiAgent[];
  activeAgent: RuyiAgent;
  activeConversationId?: string | null;
  /** V4：成果关联摘要（会话项角标与筛选） */
  resultSummary?: SidebarResultSummary;
  /** V2：搜索关键词（匹配标题与会话用户消息文本，由父层执行消息匹配） */
  searchMatches?: Set<string> | null;
  onNewConversation: () => void;
  onSelectConversation: (id: string) => void;
  onRenameConversation: (id: string, title: string) => void;
  onDeleteConversation: (id: string, options?: { deleteResults?: boolean }) => void;
  onSelectAgent: (capabilityId: RuyiCapability["id"] | null) => void;
  isMobile?: boolean;
  mobileMenuOpen?: boolean;
  onToggleMobileMenu?: () => void;
}

const capabilityIcons: Record<string, React.ReactNode> = {
  "work-query": <Search size={14} />,
  document: <FileText size={14} />,
  presentation: <PresentationIcon size={14} />,
  advisor: <Target size={14} />,
  translation: <Languages size={14} />,
  "it-service": <MonitorCog size={14} />,
};

function formatUpdatedAt(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();
  if (isToday) {
    return date.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });
  }
  return date.toLocaleDateString("zh-CN", { month: "short", day: "numeric" });
}

/** V6.1：如意工具能力（与智能体调用区分展示） */
const RUYI_TOOL_CAPABILITY_IDS = new Set<string>(["document", "presentation", "advisor", "translation"]);

type ConversationFilter = "all" | "has-result";

export default function RuyiConversationSidebar({
  showDemoUserSwitcher = false,
  conversations,
  capabilities,
  agents,
  activeAgent,
  activeConversationId,
  resultSummary,
  searchMatches = null,
  onNewConversation,
  onSelectConversation,
  onRenameConversation,
  onDeleteConversation,
  onSelectAgent,
  isMobile,
  mobileMenuOpen,
  onToggleMobileMenu,
}: RuyiConversationSidebarProps) {
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameTitle, setRenameTitle] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  // V2：会话搜索与筛选（只影响列表展示，不修改原始数据）
  const [searchKeyword, setSearchKeyword] = useState("");
  const [filter, setFilter] = useState<ConversationFilter>("all");

  // 入口示意：点击仅 toast 提示将前往的目标页面，不实际跳转（目标页面暂未接入，路径以示意为准）
  const [navToast, setNavToast] = useState<string | null>(null);
  const navToastTimerRef = useRef<number | null>(null);
  useEffect(() => () => {
    if (navToastTimerRef.current) window.clearTimeout(navToastTimerRef.current);
  }, []);
  const showPortalEntryToast = (label: string) => {
    if (navToastTimerRef.current) window.clearTimeout(navToastTimerRef.current);
    setNavToast(`将跳转到${label}`);
    navToastTimerRef.current = window.setTimeout(() => setNavToast(null), 1800);
  };

  const visibleConversations = useMemo(() => {
    let list = conversations;
    const kw = searchKeyword.trim();
    if (kw) {
      list = searchMatches
        ? list.filter((c) => c.title.includes(kw) || searchMatches.has(c.id))
        : list.filter((c) => c.title.includes(kw));
    }
    if (filter === "has-result") {
      list = list.filter((c) => (resultSummary?.byConversation[c.id] ?? 0) > 0);
    }
    return list;
  }, [conversations, searchKeyword, searchMatches, filter, resultSummary]);

  const filterActive = filter !== "all" || !!searchKeyword.trim();

  const startRename = (conversation: RuyiConversation) => {
    setRenameId(conversation.id);
    setRenameTitle(conversation.title);
  };

  const confirmRename = () => {
    if (renameId && renameTitle.trim()) {
      onRenameConversation(renameId, renameTitle.trim());
    }
    setRenameId(null);
    setRenameTitle("");
  };

  const confirmDelete = (deleteResults: boolean) => {
    if (deleteId) {
      onDeleteConversation(deleteId, { deleteResults });
    }
    setDeleteId(null);
  };

  const deleteConversation = conversations.find((c) => c.id === deleteId);

  return (
    <>
      {isMobile && mobileMenuOpen && (
        <div className="fixed inset-0 z-30 bg-black/30" onClick={onToggleMobileMenu} />
      )}

      <div
        className={`
          ${isMobile ? "fixed inset-y-0 right-0 z-40 w-64" : "w-[240px] lg:w-[280px] flex-shrink-0"}
          ${isMobile && !mobileMenuOpen ? "hidden" : "flex"}
          flex-col border-l border-[var(--ui-border)] bg-[var(--ui-surface-card)] transition-transform duration-300 ease-in-out
          ${isMobile ? "shadow-xl" : ""}
          ${isMobile && mobileMenuOpen ? "translate-x-0" : ""}
        `}
      >
        <div className="border-b border-[var(--ui-border)] p-5">
          {/* V7.2：视图切换 tab 已上移至主区顶部工具栏（tab 独立于内容区之外，同工作门户构成） */}
          {isMobile && (
            <div className="mb-2 flex justify-end">
              <button
                type="button"
                onClick={onToggleMobileMenu}
                className="rounded-full p-1 text-[var(--ui-text-body)] hover:bg-[var(--ui-surface-selected)]"
                aria-label="关闭菜单"
              >
                <X size={18} />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onNewConversation}
            className={`mb-3 flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-semibold text-[var(--ui-text-title)] shadow-sm transition-colors hover:border-theme-200 hover:bg-theme-50 hover:text-theme-700 ${panelBorderClass}`}
          >
            <span>新对话</span>
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-theme-600 text-sm leading-none text-white">
              <Plus size={12} />
            </span>
          </button>

          {/* V7.2：AI 成果入口按钮已删除——切换由左上角分段控件承载，避免重复入口 */}

          {/* 智能体调用：会话内也可随时切换当前调用智能体 */}
          <div className="mb-4" data-requirement-id="ruyi-agent-calling">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h4 className={`flex items-center gap-1.5 ${sectionTitleClass}`}>
                <Bot size={12} className="text-theme-500" />
                智能体调用
              </h4>
              <span className="truncate text-[11px] text-[var(--ui-text-weak)]">{activeAgent.name}</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {agents.map((agent) => {
                const active = activeAgent.id === agent.id;
                return (
                  <button
                    key={agent.id}
                    type="button"
                    aria-pressed={active}
                    title={`${agent.name}：${agent.description}`}
                    onClick={() => onSelectAgent(agent.capabilityId)}
                    className={`flex flex-col items-center gap-1 rounded-lg border px-1 py-2 text-center transition-colors ${
                      active
                        ? "border-theme-200 bg-theme-50 text-theme-700 dark:border-theme-800 dark:bg-theme-900/20 dark:text-theme-300"
                        : `${panelBorderClass} text-[var(--ui-text-body)] hover:border-theme-200 hover:bg-theme-50 hover:text-theme-700`
                    }`}
                  >
                    <span className={`flex h-6 w-6 items-center justify-center rounded-md ${active ? "bg-theme-600 text-white" : "bg-[var(--ui-surface-page)] text-[var(--ui-text-body)]"}`}>
                      <RuyiAgentIcon iconKey={agent.iconKey} size={12} />
                    </span>
                    <span className="w-full truncate text-[11px] font-semibold">{agent.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* V7.2：入口拆分——AI 门户（工作门户）+ 智能体平台；浅色描边按钮（§5.1.7），令牌由 --ui-* 变量承担深色切换；点击仅 toast 示意，不实际跳转 */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => showPortalEntryToast("AI门户")}
              className={`inline-flex items-center justify-center rounded-lg px-2 py-2.5 text-center text-xs font-medium text-[var(--ui-text-title)] transition-colors hover:border-theme-300 hover:bg-theme-50 hover:text-theme-700 ${panelBorderClass}`}
            >
              前往AI门户
            </button>
            <button
              type="button"
              onClick={() => showPortalEntryToast("智能体平台")}
              className={`inline-flex items-center justify-center rounded-lg px-2 py-2.5 text-center text-xs font-medium text-[var(--ui-text-title)] transition-colors hover:border-theme-300 hover:bg-theme-50 hover:text-theme-700 ${panelBorderClass}`}
            >
              前往智能体平台
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4" data-requirement-id="ruyi-conversation-management">
          {/* 用户隔离演示切换器：仅 ?demo=user-isolation 场景由父层控制渲染 */}
          {showDemoUserSwitcher && <RuyiDemoUserSwitcher />}

          {/* V2：会话搜索与筛选（输入框 8px 圆角、#F5F7FA 底、聚焦品牌色描边，§5） */}
          <div className="relative mb-2.5">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--ui-text-weak)]" />
            <input
              type="text"
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              placeholder="搜索会话标题或内容…"
              className={ruyiSearchInputClass}
              style={{ paddingLeft: "28px" }}
            />
          </div>
          <div className="mb-2.5 flex items-center gap-1">
            {([
              { id: "all", label: "全部" },
              { id: "has-result", label: "含成果" },
            ] as Array<{ id: ConversationFilter; label: string }>).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  filter === f.id
                    ? "bg-theme-600 text-white"
                    : "bg-[var(--ui-surface-page)] text-[var(--ui-text-body)] hover:bg-[var(--ui-surface-selected)] hover:text-[var(--ui-text-title)]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="mb-3 flex items-center justify-between px-1">
            <h4 className={sectionTitleClass}>历史对话</h4>
          </div>
          {visibleConversations.length === 0 ? (
            filterActive ? (
              <div className="px-1 py-4 text-center">
                <p className="text-xs text-[var(--ui-text-weak)]">没有匹配的会话</p>
                <button
                  type="button"
                  onClick={() => { setSearchKeyword(""); setFilter("all"); }}
                  className="mt-1.5 text-[11px] font-medium text-theme-600 hover:underline dark:text-theme-300"
                >
                  清除筛选
                </button>
              </div>
            ) : (
              <div className="px-1 py-4 text-center text-xs text-[var(--ui-text-weak)]">
                暂无历史会话
              </div>
            )
          ) : (
            <div className="space-y-1">
              {visibleConversations.map((conversation) => {
                const resultCount = resultSummary?.byConversation[conversation.id] ?? 0;
                // V6.1：历史对话类型标识——如意工具（公文/PPT/参谋/翻译）或智能体调用（iKnow/人力小福/IT服务助手）；
                // 如意助手默认对话不展示徽标
                const typeCapabilityId = conversation.activeCapabilityId ?? conversation.lastCapabilityId;
                const toolCapability =
                  typeCapabilityId && RUYI_TOOL_CAPABILITY_IDS.has(typeCapabilityId)
                    ? capabilities.find((c) => c.id === typeCapabilityId)
                    : undefined;
                const conversationAgent = typeCapabilityId && !toolCapability
                  ? agents.find((agent) => agent.capabilityId === typeCapabilityId && agent.id !== "ruyi-assistant")
                  : undefined;
                return (
                <div
                  key={conversation.id}
                  className={`group relative rounded-lg px-2.5 py-2 transition-all ${
                    activeConversationId === conversation.id
                      ? "bg-theme-50 text-theme-700 dark:bg-theme-900/20 dark:text-theme-300"
                      : "text-[var(--ui-text-body)] hover:bg-[var(--ui-surface-selected)] hover:text-[var(--ui-text-title)]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectConversation(conversation.id)}
                    className="w-full text-left"
                  >
                    <div className="min-w-0 pr-14">
                      <h5 className="truncate text-xs font-medium leading-5">{conversation.title}</h5>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <span className="text-[11px] text-[var(--ui-text-weak)]">
                          {formatUpdatedAt(conversation.updatedAt)}
                        </span>
                        {toolCapability && (
                          <span
                            className="inline-flex items-center gap-0.5 rounded bg-theme-50 px-1 py-px text-[11px] font-medium text-theme-700 dark:bg-theme-900/20 dark:text-theme-300"
                            title={`使用如意工具「${toolCapability.name}」的对话`}
                          >
                            {capabilityIcons[toolCapability.id] ?? <Sparkles size={11} />}
                            {toolCapability.name}
                          </span>
                        )}
                        {conversationAgent && (
                          <span
                            className="inline-flex items-center gap-0.5 rounded bg-[#D49A73]/15 px-1 py-px text-[11px] font-medium text-[var(--ui-text-body)] dark:bg-[#D49A73]/25"
                            title={`由 ${conversationAgent.name} 智能体处理`}
                          >
                            <RuyiAgentIcon iconKey={conversationAgent.iconKey} size={11} />
                            {conversationAgent.name}
                          </span>
                        )}
                        {resultCount > 0 && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-[var(--ui-surface-selected)] px-1 py-px text-[11px] font-medium text-[var(--ui-text-body)]" title={`${resultCount} 个成果`}>
                            <Inbox size={11} />
                            {resultCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                  {conversation.id !== FIXED_SYSTEM_CONVERSATION_ID && (
                  <div className="absolute right-1 top-1/2 hidden -translate-y-1/2 items-center gap-0.5 group-hover:flex">
                    <button
                      type="button"
                      onClick={() => startRename(conversation)}
                      className="rounded p-1 text-[var(--ui-text-weak)] hover:bg-[var(--ui-surface-selected)] hover:text-[var(--ui-text-title)]"
                      title="重命名"
                    >
                      <Pencil size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteId(conversation.id)}
                      className="rounded p-1 text-[var(--ui-text-weak)] hover:bg-[var(--ui-surface-selected)] hover:text-[var(--ui-text-title)]"
                      title="删除"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                  )}
                </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <RuyiConversationDialogs
        renameOpen={!!renameId}
        renameTitle={renameTitle}
        onRenameTitleChange={setRenameTitle}
        onRenameConfirm={confirmRename}
        onRenameCancel={() => {
          setRenameId(null);
          setRenameTitle("");
        }}
        deleteOpen={!!deleteId}
        deleteConversationTitle={deleteConversation?.title ?? ""}
        resultCount={deleteId ? (resultSummary?.byConversation[deleteId] ?? 0) : 0}
        onDeleteConfirm={confirmDelete}
        onDeleteCancel={() => setDeleteId(null)}
      />

      {/* 入口示意提示（样式同项目统一轻提示：底部居中深色条） */}
      {navToast && (
        <div className="fixed bottom-8 left-1/2 z-[80] -translate-x-1/2 rounded bg-gray-900 px-4 py-2 text-sm text-white shadow-xl">{navToast}</div>
      )}
    </>
  );
}
