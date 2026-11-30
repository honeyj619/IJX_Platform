import { useEffect, useState } from "react";
import RuyiModal, { modalCancelBtnClass, modalPrimaryBtnClass } from "./RuyiModal";

/** V7.1：会话重命名/删除确认弹框——统一走 RuyiModal 共享壳（harness §5.1.6 唯一参考实现）。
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

const renameInputClass =
  "mb-5 h-10 w-full rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-card)] px-3 text-sm text-[var(--ui-text-title)] outline-none transition focus:border-theme-500 focus:ring-2 focus:ring-theme-500/10 placeholder:text-[var(--ui-text-weak)]";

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
      <RuyiModal
        open={renameOpen}
        title="重命名会话"
        onClose={onRenameCancel}
        footer={
          <>
            <button type="button" onClick={onRenameCancel} className={modalCancelBtnClass}>
              取消
            </button>
            <button
              type="button"
              onClick={onRenameConfirm}
              disabled={!renameTitle.trim() || renameTitle.trim().length > 40}
              className={modalPrimaryBtnClass}
            >
              确认
            </button>
          </>
        }
      >
        <input
          type="text"
          value={renameTitle}
          onChange={(e) => onRenameTitleChange(e.target.value)}
          placeholder="输入会话标题（1-40 字）"
          maxLength={40}
          className={renameInputClass}
        />
      </RuyiModal>

      <RuyiModal
        open={deleteOpen}
        title="删除会话"
        onClose={onDeleteCancel}
        footer={
          <>
            <button type="button" onClick={onDeleteCancel} className={modalCancelBtnClass}>
              取消
            </button>
            <button type="button" onClick={() => onDeleteConfirm(deleteResults)} className={modalPrimaryBtnClass}>
              删除
            </button>
          </>
        }
      >
        <p className="text-sm leading-6 text-[var(--ui-text-body)]">
          确定要删除「{deleteConversationTitle || "该会话"}」吗？删除后对话记录无法恢复。
        </p>
        {resultCount > 0 ? (
          <label className="mt-3 flex cursor-pointer items-start gap-2.5 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-page)] px-3 py-2.5">
            <input
              type="checkbox"
              checked={deleteResults}
              onChange={(e) => setDeleteResults(e.target.checked)}
              className="mt-0.5 h-4 w-4 flex-shrink-0 accent-theme-600"
            />
            <span className="text-sm leading-5 text-[var(--ui-text-body)]">
              同时删除该会话产生的 {resultCount} 个 AI 成果
              <span className="block text-xs text-[var(--ui-text-weak)]">
                不勾选时成果默认保留，可在「AI 成果中心」查看记录
              </span>
            </span>
          </label>
        ) : (
          <p className="mt-2 text-xs leading-5 text-[var(--ui-text-weak)]">
            该会话没有产生 AI 成果。
          </p>
        )}
      </RuyiModal>
    </>
  );
}
