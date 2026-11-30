import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useRuyiStore, RUYI_MAIN_OWNER_ID } from "../store/ruyiStore";
import type { RuyiResultReference } from "../types/ruyi";
import { getRuyiResultDisplayTitle } from "../utils/ruyiResultPresentation";
import { downloadRuyiResult, RUYI_RESULT_TYPE_LABELS } from "../utils/ruyiResultDownload";
import RuyiResultPreviewModal from "../components/ruyi/RuyiResultPreviewModal";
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
 * 交互：点击列表项 → 打开预览弹框；鼠标悬浮行 → 右侧出现操作按钮，点击展开下拉菜单（下载 / 删除）。
 * 删除为软删除（状态置 deleted，可追溯），确认弹框按 harness Modal 基线。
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
      {/* V7.2：页面标题由如意空间主区顶栏视图切换承载，此处仅保留筛选与列表 */}

      <div className="flex items-center justify-between border-b border-gray-100 bg-white px-6 py-3 dark:border-gray-700 dark:bg-gray-900" data-requirement-id="ruyi-result-center">
        <div className="flex items-center gap-1">
          <span className="mr-1 text-[11px] font-medium text-gray-400">类型</span>
          {typeTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTypeFilter(t.id)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                typeFilter === t.id
                  ? "bg-theme-600 text-white"
                  : "text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-700"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-gray-400 dark:text-gray-500">如意助手生成的公文、PPT、汇报与翻译统一归档</p>
      </div>

      <div className="relative flex-1 overflow-y-auto bg-white dark:bg-gray-900">
        {totalCount === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-theme-50 dark:bg-theme-900/20">
              <Inbox className="h-7 w-7 text-theme-500" />
            </div>
            <h3 className="mb-2 text-base font-semibold text-gray-900 dark:text-white">暂无 AI 成果</h3>
            <p className="mb-5 max-w-sm text-sm text-gray-500 dark:text-gray-400">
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
            <h3 className="mb-1.5 text-sm font-semibold text-gray-900 dark:text-white">当前筛选无匹配成果</h3>
            <p className="mb-4 text-xs text-gray-500 dark:text-gray-400">换个类型再试。</p>
            <button
              type="button"
              onClick={() => setTypeFilter("all")}
              className="text-sm font-medium text-theme-600 hover:underline dark:text-theme-300"
            >
              清除筛选
            </button>
          </div>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-700/60">
            {results.map((result) => {
              const conversationExists = !!result.conversationId && !!conversations[result.conversationId];
              const menuOpen = openMenuId === result.id;
              return (
                <div
                  key={result.id}
                  className="group relative flex cursor-pointer items-center gap-3.5 px-6 py-4 transition-colors hover:bg-[#f5f7fa] dark:hover:bg-[#262727]"
                  onClick={() => setPreviewResultId(result.id)}
                  data-requirement-id="ruyi-result-permission-state"
                >
                  <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-theme-50 text-theme-600 dark:bg-theme-900/20 dark:text-theme-300">
                    {typeIcon[result.type]}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                        {getRuyiResultDisplayTitle(result)}
                      </span>
                      <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-500 dark:bg-gray-700 dark:text-gray-400">
                        {RUYI_RESULT_TYPE_LABELS[result.type]}
                      </span>
                      <span className="rounded bg-theme-50 px-1.5 py-0.5 text-[10px] font-semibold text-theme-700 dark:bg-theme-900/20 dark:text-theme-300">
                        已完成
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-gray-400 dark:text-gray-500">
                      创建于 {new Date(result.createdAt).toLocaleDateString("zh-CN", { month: "numeric", day: "numeric" })}
                    </p>
                    {conversationExists && result.conversationId && (
                      <Link
                        to={withDemo(`/pc_client/ruyi-zone/conversations/${result.conversationId}`)}
                        onClick={(e) => e.stopPropagation()}
                        className="mt-1 inline-flex items-center gap-1 text-[11px] text-gray-500 hover:text-theme-600 hover:underline dark:text-gray-400"
                      >
                        <MessageSquare size={11} />
                        来源会话
                      </Link>
                    )}
                  </div>
                  {/* 悬浮操作按钮：点击展开 下载/删除 下拉菜单 */}
                  <div className="flex-shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenMenuId(menuOpen ? null : result.id);
                      }}
                      className={`rounded-lg p-1.5 text-gray-400 transition-opacity hover:bg-gray-100 hover:text-[#606266] dark:hover:bg-gray-700 ${
                        menuOpen ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                      }`}
                      title="更多操作"
                      aria-label="更多操作"
                    >
                      <MoreVertical size={16} />
                    </button>
                    {menuOpen && (
                      <div
                        className="absolute right-5 top-full z-20 w-32 overflow-hidden rounded-lg border border-[#e4e7ed] bg-white py-1 shadow-lg dark:border-[#414243] dark:!bg-[#141414]"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            downloadRuyiResult(result);
                            setOpenMenuId(null);
                          }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-sm text-[#606266] transition-colors hover:bg-[#f5f7fa] hover:text-[#303133] dark:text-[#cfd3dc] dark:hover:bg-[#262727]"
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
                          className="flex w-full items-center gap-2 px-3 py-2 text-sm text-[#606266] transition-colors hover:bg-[#f5f7fa] hover:text-[#303133] dark:text-[#cfd3dc] dark:hover:bg-[#262727]"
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

      {/* 删除确认弹框（harness Modal 基线：black/45、16px 圆角、480px、按钮 40px/12px 间距） */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" onClick={() => setDeleteResultId(null)}>
          <div
            className="w-full max-w-[480px] rounded-xl bg-white p-6 shadow-2xl dark:!bg-[#141414]"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-semibold text-[#303133] dark:text-[#e5eaf3]">删除成果</h3>
            <p className="mt-2 text-sm leading-6 text-[#606266] dark:text-[#cfd3dc]">
              确定删除成果「{deleteTarget.title}」吗？删除后不再展示在成果列表中。
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteResultId(null)}
                className="inline-flex h-10 min-w-20 items-center justify-center rounded-lg border border-[#dcdfe6] bg-white px-5 text-sm font-medium text-[#303133] transition-colors hover:bg-[#f5f7fa] dark:border-[#414243] dark:!bg-[#141414] dark:text-[#e5eaf3] dark:hover:bg-[#262727]"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                className="inline-flex h-10 min-w-20 items-center justify-center rounded-lg bg-theme-500 px-5 text-sm font-semibold text-white transition-colors hover:bg-theme-600"
              >
                删除
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
