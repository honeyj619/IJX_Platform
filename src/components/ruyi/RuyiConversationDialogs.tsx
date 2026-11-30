import { useEffect, useState } from "react";

/** V7.1：会话重命名/删除确认弹框——统一 harness Modal 基线：
 *  遮罩 black/45、16px 圆角、480px 宽、标题 16px/600、
 *  按钮高 40px 最小宽 80px 间距 12px、取消白底 #DCDFE6 描边、主操作统一品牌主色 #B82971（不使用红色实心，
 *  红色仅用于状态/错误提示）、深色工作面 #141414 / 边框 #414243 / 标题 #E5EAF3（docs/UI_DESIGN_GUIDELINES.md §2、§5.1.6、§5.1.4）。
 *  删除会话支持勾选"同时删除产生的 AI 成果"（默认保留）。 */
interface RuyiConversationDialogsProps {
  renameOpen: boolean;
  renameTitle: string;
  onRenameTitleChange: (value: string) => void;
  onRenameConfirm: () => void;
  onRenameCancel: () => void;
  deleteOpen: boolean;
  deleteConversationTitle: string;
  /** 该会话关联的 AI 成果数（>0 时展示"同时删除成果"勾选项） */
  resultCount: number;
  onDeleteConfirm: (deleteResults: boolean) => void;
  onDeleteCancel: () => void;
}

const cancelBtn =
  "inline-flex h-10 min-w-20 items-center justify-center rounded-lg border border-[#dcdfe6] bg-white px-5 text-sm font-medium text-[#303133] transition-colors hover:bg-[#f5f7fa] dark:border-[#414243] dark:!bg-[#141414] dark:text-[#e5eaf3] dark:hover:bg-[#262727]";

const primaryBtn =
  "inline-flex h-10 min-w-20 items-center justify-center rounded-lg bg-theme-500 px-5 text-sm font-semibold text-white transition-colors hover:bg-theme-600";

export default function RuyiConversationDialogs({
  renameOpen,
  renameTitle,
  onRenameTitleChange,
  onRenameConfirm,
  onRenameCancel,
  deleteOpen,
  deleteConversationTitle,
  resultCount,
  onDeleteConfirm,
  onDeleteCancel,
}: RuyiConversationDialogsProps) {
  const [deleteResults, setDeleteResults] = useState(false);
  // 每次打开删除弹框重置勾选（默认保留成果）
  useEffect(() => {
    if (deleteOpen) setDeleteResults(false);
  }, [deleteOpen]);

  return (
    <>
      {renameOpen && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-[480px] rounded-xl bg-white p-6 shadow-2xl dark:!bg-[#141414]">
            <h3 className="mb-3 text-base font-semibold text-[#303133] dark:text-[#e5eaf3]">重命名会话</h3>
            <input
              type="text"
              value={renameTitle}
              onChange={(e) => onRenameTitleChange(e.target.value)}
              placeholder="输入会话标题（1-40 字）"
              maxLength={40}
              className="mb-5 h-10 w-full rounded-lg border border-[#dcdfe6] bg-white px-3 text-sm text-[#303133] outline-none transition focus:border-theme-500 focus:ring-2 focus:ring-[#b82971]/10 placeholder:text-[#909399] dark:border-[#414243] dark:!bg-[#141414] dark:text-[#e5eaf3]"
            />
            <div className="flex justify-end gap-3">
              <button type="button" onClick={onRenameCancel} className={cancelBtn}>
                取消
              </button>
              <button
                type="button"
                onClick={onRenameConfirm}
                disabled={!renameTitle.trim() || renameTitle.trim().length > 40}
                className={`${primaryBtn} disabled:cursor-not-allowed disabled:bg-[#c0c4cc] disabled:text-white dark:disabled:bg-[#39393a]`}
              >
                确认
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteOpen && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-[480px] rounded-xl bg-white p-6 shadow-2xl dark:!bg-[#141414]">
            <h3 className="mb-2 text-base font-semibold text-[#303133] dark:text-[#e5eaf3]">删除会话</h3>
            <p className="text-sm leading-6 text-[#606266] dark:text-[#cfd3dc]">
              确定要删除「{deleteConversationTitle || "该会话"}」吗？删除后对话记录无法恢复。
            </p>
            {resultCount > 0 ? (
              <label className="mt-3 flex cursor-pointer items-start gap-2.5 rounded-lg border border-[#e4e7ed] bg-[#f5f7fa] px-3 py-2.5 dark:border-[#414243] dark:!bg-[#1a1a1a]">
                <input
                  type="checkbox"
                  checked={deleteResults}
                  onChange={(e) => setDeleteResults(e.target.checked)}
                  className="mt-0.5 h-4 w-4 flex-shrink-0 accent-[#b82971]"
                />
                <span className="text-sm leading-5 text-[#606266] dark:text-[#cfd3dc]">
                  同时删除该会话产生的 {resultCount} 个 AI 成果
                  <span className="block text-xs text-[#909399] dark:text-[#a3a6ad]">
                    不勾选时成果默认保留，可在「AI 成果中心」查看记录
                  </span>
                </span>
              </label>
            ) : (
              <p className="mt-2 text-xs leading-5 text-[#909399] dark:text-[#a3a6ad]">
                该会话没有产生 AI 成果。
              </p>
            )}
            <div className="mt-5 flex justify-end gap-3">
              <button type="button" onClick={onDeleteCancel} className={cancelBtn}>
                取消
              </button>
              <button type="button" onClick={() => onDeleteConfirm(deleteResults)} className={primaryBtn}>
                删除
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
