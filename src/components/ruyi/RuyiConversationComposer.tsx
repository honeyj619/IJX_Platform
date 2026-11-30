import type {
  RuyiCapability,
  RuyiCapabilitySubmission,
} from "../../types/ruyi";
import { Send, Paperclip, X } from "lucide-react";
import RuyiCapabilityPanel, {
  validatePanelSubmission,
  buildPanelSubmission,
  type RuyiPanelDrafts,
} from "./capability/RuyiCapabilityPanel";

/**
 * V6 统一对话输入容器（如意空间首页空白工作区 + 会话页共用）：
 *
 * ┌──────────────────────────────┐
 * │ [已选插件 chip ×] 多行文字输入 │
 * │                附件  发送     │
 * └──────────────────────────────┘
 * ┌──────────────────────────────┐
 * │ 当前插件配置（独立卡片，下方） │
 * └──────────────────────────────┘
 *
 * - 插件选择入口不在对话框内（新对话首页的插件 tab / 会话内重新生成承载选择）
 * - 对话框只承载输入、已选插件 chip；插件配置面板是输入卡下方的独立卡片（V7.2 吸顶规范）：
 *   首页插件 tab 吸顶后向下滚动，输入卡自然移出视口，吸顶行下方直接是参数面板，
 *   不得出现「吸顶 tab + 输入框残留」的叠层（四个插件行为一致）
 * - 普通发送与插件提交在此分流（单一发送按钮）
 * - 首页和会话页不得各自实现输入框
 */

interface RuyiConversationComposerProps {
  /** 当前选中插件完整定义（null = 普通对话；插件选择入口已移出对话框，由首页插件 tab 承载） */
  activePlugin: RuyiCapability | null;
  onSelectPlugin: (capabilityId: RuyiCapability["id"]) => void;
  input: string;
  onInputChange: (value: string) => void;
  /** 普通问答发送（无插件时） */
  onSend: () => void;
  /** 插件提交（有插件且校验通过时） */
  onSubmitPlugin: (submission: RuyiCapabilitySubmission) => void;
  /** V7.1：附件上传（发送按钮旁固定回形针入口，所有工具可用；点击打开文件选择） */
  onUploadAttachment: () => void;
  /** V7.1：当前输入态附件（随发送一起提交） */
  attachments: string[];
  onRemoveAttachment: (name: string) => void;
  /** 插件草稿（按插件分槽） */
  panelDrafts: RuyiPanelDrafts;
  onPanelDraftChange: (patch: Partial<RuyiPanelDrafts>) => void;
  /** 提交中（防重复点击） */
  submitting?: boolean;
  /** 输入框提示语（普通对话随智能体/会话变化） */
  placeholder?: string;
}

export default function RuyiConversationComposer({
  activePlugin,
  onSelectPlugin,
  input,
  onInputChange,
  onSend,
  onSubmitPlugin,
  onUploadAttachment,
  attachments,
  onRemoveAttachment,
  panelDrafts,
  onPanelDraftChange,
  submitting,
  placeholder,
}: RuyiConversationComposerProps) {
  // 插件面板：仅四插件（agent 能力不出现）
  const panelCapability = activePlugin && activePlugin.mode !== "agent" ? activePlugin : null;
  // V7.1：翻译支持文件翻译——无附件且无文本时提示（附件/文本任一即可发送）
  const baseValidationError = panelCapability
    ? validatePanelSubmission(panelCapability, panelDrafts, input)
    : "";
  const validationError =
    panelCapability?.id === "translation" && attachments.length === 0 && !input.trim()
      ? "请上传翻译文件，或在输入框粘贴要翻译的内容"
      : baseValidationError;
  const sendDisabled = !!panelCapability && (!!validationError || !!submitting);

  const handleSend = () => {
    if (panelCapability) {
      const error = validatePanelSubmission(panelCapability, panelDrafts, input);
      if (error) return; // 校验失败不发送（配置区下方已提示）
      onSubmitPlugin(buildPanelSubmission(panelCapability, panelDrafts, input));
      return;
    }
    onSend();
  };

  return (
    <div data-requirement-id="ruyi-conversation-composer">
      {/* ===== 输入容器（V6：插件选择入口已移出对话框，由首页插件 tab / 会话重新生成承载） ===== */}
      <div
        className="rounded-2xl border-2 border-[var(--ui-border)] bg-[var(--ui-surface-card)] shadow-sm transition-all focus-within:border-theme-200 focus-within:ring-1 focus-within:ring-theme-100"
        data-requirement-id="ruyi-conversation-input-box"
      >
      {/* ===== 输入区 ===== */}
      <div className="p-4 md:p-5">
        {/* 已选插件 chip（关闭=收起面板，恢复普通输入） */}
        {panelCapability && (
          <div className="mb-2 flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-theme-600 px-2.5 py-1 text-xs font-semibold text-white">
              {panelCapability.name}创作
              <button
                type="button"
                onClick={() => onSelectPlugin(panelCapability.id)}
                className="ml-0.5 rounded-full p-0.5 transition-colors hover:bg-white/20"
                aria-label={`收起${panelCapability.name}插件`}
                title="收起插件，恢复普通对话"
              >
                <span className="text-xs leading-none">×</span>
              </button>
            </span>
            <span className="text-[11px] text-[var(--ui-text-weak)]">插件参数将随发送一起提交</span>
          </div>
        )}
        {/* 已上传附件 chips（V7.1：随发送一起提交） */}
        {attachments.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-2">
            {attachments.map((name) => (
              <span
                key={name}
                className="inline-flex max-w-[240px] items-center gap-1.5 rounded-full border border-[var(--ui-border)] bg-[var(--ui-surface-page)] px-2.5 py-1 text-xs text-[var(--ui-text-body)]"
                title={name}
              >
                <Paperclip size={11} className="flex-shrink-0 text-theme-500" />
                <span className="truncate">{name}</span>
                <button
                  type="button"
                  onClick={() => onRemoveAttachment(name)}
                  className="ml-0.5 rounded-full p-0.5 text-[var(--ui-text-weak)] transition-colors hover:bg-[var(--ui-surface-selected)] hover:text-[var(--ui-text-body)]"
                  aria-label={`移除附件 ${name}`}
                >
                  <X size={10} />
                </button>
              </span>
            ))}
          </div>
        )}
        <textarea
          data-requirement-id="ruyi-conversation-input"
          value={input}
          onChange={(e) => onInputChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
          placeholder={panelCapability?.promptPlaceholder ?? placeholder ?? "请输入你的问题或工作要求"}
          className="min-h-[96px] w-full resize-none border-none bg-transparent pr-2 text-base leading-7 text-[var(--ui-text-title)] outline-none placeholder:text-[var(--ui-text-weak)]"
        />
        {/* 操作行：发送 + 附件上传（V7.1：回形针固定在发送按钮旁，所有工具/普通对话可用） */}
        <div className="mt-2 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onUploadAttachment}
            className="rounded-full p-2 text-[var(--ui-text-weak)] transition-colors hover:bg-theme-50 hover:text-theme-500 dark:hover:bg-theme-900/20"
            title="上传附件（文件翻译请在此上传文档）"
            aria-label="上传附件"
          >
            <Paperclip size={18} />
          </button>
          <button
            type="button"
            onClick={handleSend}
            disabled={sendDisabled}
            title={sendDisabled && validationError ? validationError : undefined}
            className={`inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-sm font-semibold text-white shadow-sm transition-all ${
              sendDisabled
                ? "cursor-not-allowed bg-[var(--ui-text-weak)] shadow-none dark:bg-[var(--ui-surface-selected)]"
                : "bg-gradient-to-r from-theme-500 to-theme-600 hover:from-theme-600 hover:to-theme-700 hover:shadow"
            }`}
          >
            <Send size={16} />
            发送
          </button>
        </div>
      </div>

      </div>

      {/* ===== 当前插件配置区（V7.2：输入卡下方的独立卡片——吸顶滚动时输入卡移出视口，面板直达吸顶行下方） ===== */}
      {panelCapability && (
        <div
          className="mt-3 rounded-2xl border-2 border-[var(--ui-border)] bg-[var(--ui-surface-card)] shadow-sm"
          data-requirement-id="ruyi-plugin-panel-card"
        >
          <div className="px-4 pb-4 pt-3 md:px-5">
            <RuyiCapabilityPanel
              capability={panelCapability}
              variant="full"
              drafts={panelDrafts}
              promptText={input}
              onDraftChange={onPanelDraftChange}
            />
            {validationError && (
              <div className="mt-2 text-xs text-red-500" role="alert">
                {validationError}
              </div>
            )}
            <p className="mt-2 text-[11px] leading-4 text-[var(--ui-text-weak)]">
              插件负责收集参数；在上方输入框补充需求后点击「发送」一起提交。
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
