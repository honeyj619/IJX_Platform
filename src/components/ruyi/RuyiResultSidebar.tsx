import { useMemo, useState } from "react";
import { Search, FileText, Presentation, BarChart3, Languages, Inbox } from "lucide-react";
import { useRuyiStore, RUYI_MAIN_OWNER_ID } from "../../store/ruyiStore";
import type { RuyiResultReference } from "../../types/ruyi";
import { getRuyiResultDisplayTitle } from "../../utils/ruyiResultPresentation";
import { downloadRuyiResult, RUYI_RESULT_TYPE_LABELS } from "../../utils/ruyiResultDownload";
import RuyiResultPreviewModal from "./RuyiResultPreviewModal";
import { ruyiSectionTitleClass as sectionTitleClass, ruyiSearchInputClass } from "./ruyiSidebarTokens";

/**
 * V7.2：AI 成果视图导航栏——与如意空间对话导航栏（RuyiConversationSidebar）同一套布局设计规范：
 * - 同宽度（240/280px）、同令牌（--ui-* 语义变量 / theme-* 品牌类）、同搜索框与列表项样式
 * - 内容：搜索 + 最近 10 条成果记录；视图切换 tab 不在本栏（由主区顶部工具栏承载，独立于内容区之外）
 * - 点击记录 = 预览弹框（成果卡片交互规范：打开成果一律走 RuyiResultPreviewModal，不跳工作台）
 */

const resultTypeIcon: Record<RuyiResultReference["type"], React.ReactNode> = {
  document: <FileText size={13} />,
  presentation: <Presentation size={13} />,
  report: <BarChart3 size={13} />,
  translation: <Languages size={13} />,
};

const sortByCreatedDesc = (list: RuyiResultReference[]) =>
  list.slice().sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

export default function RuyiResultSidebar() {
  const ownerId = useRuyiStore((s) => s.currentOwnerId) ?? RUYI_MAIN_OWNER_ID;
  const getOwnerResults = useRuyiStore((s) => s.getOwnerResults);
  const [keyword, setKeyword] = useState("");
  const [previewId, setPreviewId] = useState<string | null>(null);

  const results = useMemo(
    () => getOwnerResults(ownerId, { status: "completed" }),
    [getOwnerResults, ownerId],
  );
  // 最近记录：按创建时间倒序取前 10 条
  const recentResults = useMemo(
    () =>
      results
        .slice()
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 10),
    [results],
  );
  // 无关键词：最近 10 条；有关键词：在全量已完成成果中搜索（仍取前 10 条），不局限于最近记录
  const displayResults = useMemo(() => {
    const kw = keyword.trim();
    if (!kw) return recentResults;
    return sortByCreatedDesc(results.filter((r) => getRuyiResultDisplayTitle(r).includes(kw))).slice(0, 10);
  }, [recentResults, results, keyword]);

  const previewResult = previewId ? results.find((r) => r.id === previewId) ?? null : null;

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString("zh-CN", { month: "numeric", day: "numeric" });

  return (
    <div className="flex w-[240px] flex-shrink-0 flex-col border-l border-[var(--ui-border)] bg-[var(--ui-surface-card)] lg:w-[280px]">
      {/* 顶部：搜索（与对话导航栏搜索框同规格：8px 圆角、#F5F7FA 底、聚焦品牌色描边） */}
      <div className="border-b border-[var(--ui-border)] p-5">
        <div className="relative">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--ui-text-weak)]" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="搜索成果标题…"
            className={ruyiSearchInputClass}
            style={{ paddingLeft: "28px" }}
          />
        </div>
      </div>

      {/* 滚动区：最近 10 条记录 */}
      <div className="flex-1 overflow-y-auto px-4 py-4" data-requirement-id="ruyi-result-sidebar">
        <div className="mb-3 flex items-center justify-between px-1">
          <h4 className={sectionTitleClass}>最近记录</h4>
          <span className="text-[11px] text-[var(--ui-text-weak)]">
            {keyword.trim() ? "匹配前 10 条" : "近 10 条"}
          </span>
        </div>
        {displayResults.length === 0 ? (
          <div className="px-1 py-4 text-center">
            {results.length === 0 ? (
              <>
                <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-[var(--ui-surface-page)]">
                  <Inbox size={16} className="text-[var(--ui-text-weak)]" />
                </div>
                <p className="text-xs text-[var(--ui-text-weak)]">暂无成果记录</p>
              </>
            ) : (
              <>
                <p className="text-xs text-[var(--ui-text-weak)]">没有匹配的记录</p>
                <button
                  type="button"
                  onClick={() => setKeyword("")}
                  className="mt-1.5 text-[11px] font-medium text-theme-600 hover:underline dark:text-theme-300"
                >
                  清除搜索
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-1">
            {displayResults.map((result) => (
              <button
                key={result.id}
                type="button"
                onClick={() => setPreviewId(result.id)}
                title={`预览「${getRuyiResultDisplayTitle(result)}」`}
                className="w-full rounded-lg px-2.5 py-2 text-left transition-all hover:bg-[var(--ui-surface-selected)]"
              >
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md bg-theme-50 text-theme-600 dark:bg-theme-900/20 dark:text-theme-300">
                    {resultTypeIcon[result.type]}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-[var(--ui-text-title)]">
                      {getRuyiResultDisplayTitle(result)}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--ui-text-weak)]">
                      {RUYI_RESULT_TYPE_LABELS[result.type]} · 创建于 {formatDate(result.createdAt)}
                    </p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 预览弹框（成果卡片交互规范：打开成果 = 预览弹框，不离开当前页面） */}
      {previewResult && (
        <RuyiResultPreviewModal
          result={previewResult}
          onClose={() => setPreviewId(null)}
          onDownload={(r) => downloadRuyiResult(r)}
        />
      )}
    </div>
  );
}
