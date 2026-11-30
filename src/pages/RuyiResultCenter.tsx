import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useRuyiStore, RUYI_MAIN_OWNER_ID } from "../store/ruyiStore";
import type { RuyiResultReference } from "../types/ruyi";
import { getRuyiResultDisplayTitle } from "../utils/ruyiResultPresentation";
import { downloadRuyiResult, RUYI_RESULT_TYPE_LABELS } from "../utils/ruyiResultDownload";
import RuyiResultPreviewModal from "../components/ruyi/RuyiResultPreviewModal";
import RuyiModal, { modalCancelBtnClass, modalPrimaryBtnClass } from "../components/ruyi/RuyiModal";
import { Download, Trash2, FileText, Presentation, BarChart3, Languages, MessageSquare, Inbox, MoreVertical } from "lucide-react";

type TypeFilter = "all" | "document" | "presentation" | "report" | "translation";

const typeTabs: Array<{ id: TypeFilter; label: string }> = [
  { id: "all", label: "全部" },
  { id: "document", label: "公文" },
  { id: "presentation", label: "PPT" },
  { id: "report", label: "汇报" },
  { id: "translation", label: "翻译" },
];

const typeIcon: Record<RuyiResultReference["type"], React.ReactNode> = {
  document: <FileText size={16} />,
  presentation: <Presentation size={16} />,
  report: <BarChart3 size={16} />,
  translation: <Languages size={16} />,
};

/**
 * V7.2：AI 成果中心——纯成果列表（仅展示已完成成果；已删除成果不在列表中出现）。
 * 交互：点击列表项 → 打开预览弹框；鼠标悬浮/键盘聚焦行 → 右侧出现操作按钮，点击展开下拉菜单（下载 / 删除）。
 * 删除为软删除（状态置 deleted，可追溯），确认弹框走 RuyiModal 共享壳（harness §5.1.6 唯一参考实现）。
 * 颜色全部走 --ui-* 语义变量（§2），深色自动切换，不得使用 Tailwind gray 系列散值与硬编码 hex。
 */
interface RuyiResultCenterProps {
  demoId?: string | null;
}

export default function RuyiResultCenter({ demoId }: RuyiResultCenterProps) {
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [previewResultId, setPreviewResultId] = useState<string | null>(null);
  const [deleteResultId, setDeleteResultId] = useState<string | null>(null);
  /** 当前展开操作菜单的成果 id（null = 无） */
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const ownerId = useRuyiStore((s) => s.currentOwnerId) ?? RUYI_MAIN_OWNER_ID;
  const getOwnerResults = useRuyiStore((s) => s.getOwnerResults);
  const deleteResult = useRuyiStore((s) => s.deleteResult);
  const conversations = useRuyiStore((s) => s.conversations);

  // V7.2：已删除成果不展示在列表中——查询恒为 completed
  const results = useMemo(
    () => getOwnerResults(ownerId, { type: typeFilter, status: "completed" }),
    [getOwnerResults, ownerId, typeFilter],
  );
  const totalCount = useMemo(() => getOwnerResults(ownerId, { status: "completed" }).length, [getOwnerResults, ownerId]);
  const previewResult = previewResultId ? results.find((r) => r.id === previewResultId) ?? null : null;
  const deleteTarget = deleteResultId ? useRuyiStore.getState().results[deleteResultId] : null;

  const withDemo = (to: string) => (demoId ? `${to}${to.includes("?") ? "&" : "?"}demo=${demoId}` : to);

  const handleDeleteConfirm = () => {
    if (deleteResultId) deleteResult(deleteResultId);
    setDeleteResultId(null);
    setOpenMenuId(null);
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* V7.2：页面标题由主区顶部工具栏视图切换承载，此处仅保留筛选与列表 */}

      <div className="flex items-center justify-between border-b border-[var(--ui-border)] bg-[var(--ui-surface-card)] px-6 py-3" data-requirement-id="ruyi-result-center">
        <div className="flex items-center gap-1">
          <span className="mr-1 text-[11px] font-medium text-[var(--ui-text-weak)]">类型</span>
          {typeTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTypeFilter(t.id)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                typeFilter === t.id
                  ? "bg-theme-600 text-white"
                  : "text-[var(--ui-text-body)] hover:bg-[var(--ui-surface-selected)] hover:text-[var(--ui-text-title)]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-[var(--ui-text-weak)]">如意助手生成的公文、PPT、汇报与翻译统一归档</p>
      </div>

      <div className="relative flex-1 overflow-y-auto bg-[var(--ui-surface-card)]">
        {totalCount === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-theme-50 dark:bg-theme-900/20">
              <Inbox className="h-7 w-7 text-theme-500" />
            </div>
            <h3 className="mb-2 text-base font-semibold text-[var(--ui-text-title)]">暂无 AI 成果</h3>
            <p className="mb-5 max-w-sm text-sm text-[var(--ui-text-body)]">
              在对话中生成的公文、PPT、汇报会自动归档到这里。
            </p>
            <Link
              to={withDemo("/pc_client/ruyi-zone")}
              className="rounded-lg bg-theme-500 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-theme-600"
            >
              前往对话
            </Link>
          </div>
        ) : results.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <h3 className="mb-1.5 text-sm font-semibold text-[var(--ui-text-title)]">当前筛选无匹配成果</h3>
            <p className="mb-4 text-xs text-[var(--ui-text-body)]">换个类型再试。</p>
            <button
              type="button"
              onClick={() => setTypeFilter("all")}
              className="text-sm font-medium text-theme-600 hover:underline dark:text-theme-300"
            >
              清除筛选
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[var(--ui-border)]">
            {results.map((result) => {
              const conversationExists = !!result.conversationId && !!conversations[result.conversationId];
              const menuOpen = openMenuId === result.id;
              return (
                <div
                  key={result.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`预览「${getRuyiResultDisplayTitle(result)}」`}
                  className="group relative flex cursor-pointer items-center gap-3.5 px-6 py-4 transition-colors hover:bg-[var(--ui-surface-selected)] focus-visible:bg-[var(--ui-surface-selected)] focus-visible:outline-none"
                  onClick={() => setPreviewResultId(result.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setPreviewResultId(result.id);
                    }
                  }}
                  data-requirement-id="ruyi-result-permission-state"
                >
                  <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-theme-50 text-theme-600 dark:bg-theme-900/20 dark:text-theme-300">
                    {typeIcon[result.type]}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-semibold text-[var(--ui-text-title)]">
                        {getRuyiResultDisplayTitle(result)}
                      </span>
                      <span className="rounded bg-[var(--ui-surface-selected)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--ui-text-body)]">
                        {RUYI_RESULT_TYPE_LABELS[result.type]}
                      </span>
                      <span className="rounded bg-theme-50 px-1.5 py-0.5 text-[11px] font-semibold text-theme-700 dark:bg-theme-900/20 dark:text-theme-300">
                        已完成
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--ui-text-weak)]">
                      创建于 {new Date(result.createdAt).toLocaleDateString("zh-CN", { month: "numeric", day: "numeric" })}
                    </p>
                    {conversationExists && result.conversationId && (
                      <Link
                        to={withDemo(`/pc_client/ruyi-zone/conversations/${result.conversationId}`)}
                        onClick={(e) => e.stopPropagation()}
                        className="mt-1 inline-flex items-center gap-1 text-[11px] text-[var(--ui-text-body)] hover:text-theme-600 hover:underline dark:text-[var(--ui-text-body)]"
                      >
                        <MessageSquare size={11} />
                        来源会话
                      </Link>
                    )}
                  </div>
                  {/* 悬浮/键盘聚焦操作按钮：点击展开 下载/删除 下拉菜单 */}
                  <div className="flex-shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenMenuId(menuOpen ? null : result.id);
                      }}
                      className={`rounded-lg p-1.5 text-[var(--ui-text-weak)] transition-opacity hover:bg-[var(--ui-surface-page)] hover:text-[var(--ui-text-body)] focus-visible:opacity-100 ${
                        menuOpen ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
                      }`}
                      title="更多操作"
                      aria-label="更多操作"
                    >
                      <MoreVertical size={16} />
                    </button>
                    {menuOpen && (
                      <div
                        className="absolute right-5 top-full z-20 w-32 overflow-hidden rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-card)] py-1 shadow-lg"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            downloadRuyiResult(result);
                            setOpenMenuId(null);
                          }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-sm text-[var(--ui-text-body)] transition-colors hover:bg-[var(--ui-surface-selected)] hover:text-[var(--ui-text-title)]"
                        >
                          <Download size={14} />
                          下载
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteResultId(result.id);
                            setOpenMenuId(null);
                          }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-sm text-[var(--ui-text-body)] transition-colors hover:bg-[var(--ui-surface-selected)] hover:text-[var(--ui-text-title)]"
                        >
                          <Trash2 size={14} />
                          删除
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {/* 菜单展开时的点击空白关闭层 */}
        {openMenuId && (
          <div
            className="fixed inset-0 z-10"
            onClick={() => setOpenMenuId(null)}
            aria-hidden="true"
          />
        )}
      </div>

      {/* 预览弹框（点击列表项打开） */}
      {previewResult && (
        <RuyiResultPreviewModal
          result={previewResult}
          onClose={() => setPreviewResultId(null)}
          onDownload={(r) => downloadRuyiResult(r)}
        />
      )}

      {/* 删除确认弹框（RuyiModal 共享壳：harness Modal 基线唯一实现，主操作=品牌主色不使用红色） */}
      <RuyiModal
        open={!!deleteTarget}
        title="删除成果"
        onClose={() => setDeleteResultId(null)}
        closeOnMask
        footer={
          <>
            <button
              type="button"
              onClick={() => setDeleteResultId(null)}
              className={modalCancelBtnClass}
            >
              取消
            </button>
            <button type="button" onClick={handleDeleteConfirm} className={modalPrimaryBtnClass}>
              删除
            </button>
          </>
        }
      >
        {deleteTarget && (
          <p className="text-sm leading-6 text-[var(--ui-text-body)]">
            确定删除成果「{deleteTarget.title}」吗？删除后不再展示在成果列表中。
          </p>
        )}
      </RuyiModal>
    </div>
  );
}
