import { X, Download, FileText, Presentation, BarChart3, Languages, ListChecks, Settings2 } from "lucide-react";
import type { RuyiResultReference } from "../../types/ruyi";
import { buildRuyiResultPreviewContent, RUYI_RESULT_TYPE_LABELS } from "../../utils/ruyiResultDownload";

const typeIcon: Record<RuyiResultReference["type"], React.ReactNode> = {
  document: <FileText size={16} />,
  presentation: <Presentation size={16} />,
  report: <BarChart3 size={16} />,
  translation: <Languages size={16} />,
};

/**
 * V4：成果预览弹框（成果中心与会话内成果卡共用）
 * 展示生成快照（参数/模板/大纲）+ 只读正文预览 + 下载入口；不跳工作台。
 */
interface RuyiResultPreviewModalProps {
  result: RuyiResultReference;
  onClose: () => void;
  onDownload?: (result: RuyiResultReference) => void;
}

export default function RuyiResultPreviewModal({ result, onClose, onDownload }: RuyiResultPreviewModalProps) {
  const snapshot = result.snapshot;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      onClick={onClose}
      data-requirement-id="ruyi-result-preview"
    >
      <div
        className="flex max-h-[85vh] w-full max-w-[640px] flex-col overflow-hidden rounded-xl bg-white shadow-2xl dark:!bg-[#141414]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 头部 */}
        <div className="flex flex-shrink-0 items-center justify-between gap-3 border-b border-[#e4e7ed] px-5 py-4 dark:border-[#414243]">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-theme-50 text-theme-600 dark:bg-theme-900/20 dark:text-theme-300">
              {typeIcon[result.type]}
            </span>
            <div className="min-w-0">
              <h3 className="truncate text-base font-semibold text-[#303133] dark:text-[#e5eaf3]">{result.title}</h3>
              <p className="mt-0.5 text-xs text-[#909399]">
                {RUYI_RESULT_TYPE_LABELS[result.type]} · 已完成 · 生成于{" "}
                {new Date(result.createdAt).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}
              </p>
            </div>
          </div>
          <div className="flex flex-shrink-0 items-center gap-2">
            {onDownload && (
              <button
                type="button"
                onClick={() => onDownload(result)}
                className="inline-flex h-10 min-w-20 items-center justify-center gap-1.5 rounded-lg border border-[#dcdfe6] bg-white px-4 text-sm font-medium text-[#303133] transition-colors hover:bg-[#f5f7fa] dark:border-[#414243] dark:!bg-[#141414] dark:text-[#e5eaf3] dark:hover:bg-[#262727]"
              >
                <Download size={13} />
                下载
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="h-10 w-10 items-center justify-center rounded-lg text-[#909399] transition-colors hover:bg-[#f5f7fa] dark:hover:bg-[#262727] sm:flex"
              aria-label="关闭预览"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* 快照区（参数/模板/大纲） */}
        {snapshot && (snapshot.paramsSummary.length > 0 || snapshot.templateName || (snapshot.outline?.length ?? 0) > 0) && (
          <div className="flex-shrink-0 space-y-3 border-b border-[#e4e7ed] bg-[#f5f7fa] px-5 py-3.5 dark:border-[#414243] dark:!bg-[#1a1a1a]">
            {snapshot.paramsSummary.length > 0 && (
              <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                {snapshot.paramsSummary.map((p) => (
                  <span key={p.label} className="text-xs text-[#909399] dark:text-[#a3a6ad]">
                    {p.label}：<span className="font-medium text-[#606266] dark:text-[#cfd3dc]">{p.value}</span>
                  </span>
                ))}
              </div>
            )}
            {snapshot.templateName && (
              <div className="flex items-center gap-1.5 text-xs text-[#909399] dark:text-[#a3a6ad]">
                <Settings2 size={12} className="text-theme-500" />
                模板：<span className="font-medium text-[#606266] dark:text-[#cfd3dc]">{snapshot.templateName}</span>
              </div>
            )}
            {(snapshot.outline?.length ?? 0) > 0 && (
              <div>
                <div className="mb-1 flex items-center gap-1.5 text-xs text-[#909399] dark:text-[#a3a6ad]">
                  <ListChecks size={12} className="text-theme-500" />
                  大纲
                </div>
                <ol className="ml-5 list-decimal space-y-0.5 text-xs leading-5 text-[#606266] dark:text-[#cfd3dc]">
                  {snapshot.outline!.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        )}

        {/* 正文预览 */}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <pre className="whitespace-pre-wrap font-sans text-sm leading-7 text-[#606266] dark:text-[#cfd3dc]">
            {buildRuyiResultPreviewContent(result)}
          </pre>
        </div>
      </div>
    </div>
  );
}
