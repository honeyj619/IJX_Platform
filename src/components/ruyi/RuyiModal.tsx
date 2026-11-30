import type { ReactNode } from "react";

/**
 * V7.2：如意空间页面内 Modal 共享壳——harness §5.1.6 基线的唯一实现（参考实现收敛）：
 * - 遮罩 black/45、16px 圆角（rounded-xl）、确认类 480px / 内容类 640px、标题 16px/600
 * - 按钮：取消=白底描边标题黑、主操作=品牌主色 #B82971（bg-theme-500）白字，高 40px 最小宽 80px 间距 12px
 * - 颜色全部走 --ui-* 语义变量，深色自动切换，不得使用 Tailwind gray 系列散值与硬编码 hex（§2、§5.1.6）
 * - 使用方：RuyiConversationDialogs（重命名/删除会话）、RuyiResultCenter（删除成果）
 */

/** 取消按钮（白底描边标题黑）——同一基线，禁止各弹框再手写样式 */
export const modalCancelBtnClass =
  "inline-flex h-10 min-w-20 items-center justify-center rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-card)] px-5 text-sm font-medium text-[var(--ui-text-title)] transition-colors hover:bg-[var(--ui-surface-page)]";

/** 主操作按钮（品牌主色实心，含删除等危险确认——红色仅用于状态/错误提示） */
export const modalPrimaryBtnClass =
  "inline-flex h-10 min-w-20 items-center justify-center rounded-lg bg-theme-500 px-5 text-sm font-semibold text-white transition-colors hover:bg-theme-600 disabled:cursor-not-allowed disabled:bg-[var(--ui-text-weak)] dark:disabled:bg-[var(--ui-surface-selected)]";

interface RuyiModalProps {
  open: boolean;
  title: string;
  /** 480 = 确认类；640 = 内容类（§5.1.6） */
  width?: 480 | 640;
  onClose: () => void;
  /** 点击遮罩关闭（默认关闭——输入类弹框误触遮罩会丢失已输入内容） */
  closeOnMask?: boolean;
  children: ReactNode;
  /** 底部操作按钮（取消/主操作，右对齐 gap-3） */
  footer: ReactNode;
}

export default function RuyiModal({ open, title, width = 480, onClose, closeOnMask = false, children, footer }: RuyiModalProps) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/45 p-4"
      onClick={closeOnMask ? onClose : undefined}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`w-full ${width === 640 ? "max-w-[640px]" : "max-w-[480px]"} rounded-xl bg-[var(--ui-surface-card)] p-6 shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="mb-2 text-base font-semibold text-[var(--ui-text-title)]">{title}</h3>
        {children}
        <div className="mt-5 flex justify-end gap-3">{footer}</div>
      </div>
    </div>
  );
}
