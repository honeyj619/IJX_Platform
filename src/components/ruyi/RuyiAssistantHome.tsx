import { useEffect, useRef } from 'react';
import { RUYI_ASSISTANT_AVATAR } from '../../data/people';
import type { RuyiCapability, RuyiCapabilitySubmission } from "../../types/ruyi";
import type { RuyiAgent } from "../../data/ruyiCapabilities";
import { Sparkles } from "lucide-react";
import RuyiAgentIcon from "./RuyiAgentIcon";
import RuyiConversationComposer from "./RuyiConversationComposer";
import RuyiPluginBar from "./capability/RuyiPluginBar";
import { ruyiPluginCapabilityIds } from "../../data/ruyiToolPanel";
import type { RuyiPanelDrafts } from "./capability/RuyiCapabilityPanel";

/**
 * V6 如意空间「新对话空白工作区」（所有智能体统一复用此组件）：
 * - V7.2 固定骨架：顶锚定布局（pt-24），不随内容高度垂直居中——
 *   ① 问候区（头像+问候语）固定位置；② 插件 tab 槽位恒渲染（如意助手显示插件胶囊，
 *   其余智能体渲染同尺寸透明占位），保证对话框起点跨智能体完全一致；
 *   ③ 「试试这样问」位于对话框下方，不影响上方锚定
 * - V6：插件激活后页面定位上移，以插件 tab 吸顶，配置面板随输入容器在其下方展开
 */

interface RuyiAssistantHomeProps {
  ownerName: string;
  /** 全量内置能力（插件 tab 取四插件用） */
  capabilities: RuyiCapability[];
  activeAgent: RuyiAgent;
  activeCapabilityId?: string | null;
  /** 推荐问题（点击填入输入框，不直接发送） */
  suggestedPrompts: string[];
  input: string;
  onInputChange: (value: string) => void;
  onSend: () => void;
  onSelectCapability: (capabilityId: RuyiCapability["id"]) => void;
  onSelectAgent: (capabilityId: RuyiCapability["id"] | null) => void;
  /** V7.1：附件上传（发送按钮旁固定回形针）与输入态附件 */
  onUploadAttachment: () => void;
  attachments: string[];
  onRemoveAttachment: (name: string) => void;
  /** 统一插件提交（插件选中时发送走此链路） */
  panelDrafts: RuyiPanelDrafts;
  onPanelDraftChange: (patch: Partial<RuyiPanelDrafts>) => void;
  onSubmitCapability?: (submission: RuyiCapabilitySubmission) => void;
  capabilitySubmitting?: boolean;
}

export default function RuyiAssistantHome({
  ownerName,
  capabilities,
  activeAgent,
  activeCapabilityId,
  suggestedPrompts,
  input,
  onInputChange,
  onSend,
  onSelectCapability,
  onUploadAttachment,
  attachments,
  onRemoveAttachment,
  panelDrafts,
  onPanelDraftChange,
  onSubmitCapability,
  capabilitySubmitting,
}: RuyiAssistantHomeProps) {
  const activeCapability = capabilities.find((c) => c.id === activeCapabilityId);
  const isRuyiAssistant = activeAgent.id === "ruyi-assistant";
  // V7.2：仅四个如意插件（公文/PPT/参谋/翻译）算"插件激活"——
  // agent 类能力（it-service 等 instant/agent 模式）不得触发吸顶滚动，否则页面被滚过头像
  const isPluginActive =
    !!activeCapability && ruyiPluginCapabilityIds.includes(activeCapability.id);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const pluginTabsRef = useRef<HTMLDivElement>(null);

  // V6：插件激活后页面定位上移——滚动容器定位到插件 tab（tab 在容器内 sticky 吸顶）
  useEffect(() => {
    if (!isPluginActive) return;
    const container = scrollContainerRef.current;
    const tabs = pluginTabsRef.current;
    if (!container || !tabs) return;
    const containerRect = container.getBoundingClientRect();
    const tabsRect = tabs.getBoundingClientRect();
    const target = container.scrollTop + (tabsRect.top - containerRect.top) - 8;
    container.scrollTo({ top: Math.max(target, 0), behavior: "smooth" });
  }, [isPluginActive, activeCapabilityId]);

  return (
    // 注意：顶锚定间距必须放内层列（pt-24 在外层滚动容器上会把 sticky 插件行钉在 96px 处，上方死区露出面板内容）
    <div ref={scrollContainerRef} className="flex flex-1 flex-col overflow-y-auto px-6 pb-8 md:px-8" data-requirement-id="ruyi-unified-entry">
      {/* V7.2 固定骨架：顶锚定，所有智能体结构/间距完全一致 */}
      <div className="mx-auto flex w-full max-w-4xl flex-col pt-24">
        {/* 简洁欢迎区（固定位置）；安全小吉意图路由需求锚定于此 */}
        <div
          className="mb-8 flex flex-col items-center text-center"
          data-requirement-id={activeAgent.id === "security-xiaoji" ? "ruyi-security-xiaoji-routing" : undefined}
        >
          {/* V7.2：问候区全智能体同构——头像按智能体区分（如意助手照片，其余品牌底智能体图标），问候语随智能体 */}
          <div className="relative mb-5">
            <div className="absolute -inset-2 rounded-full bg-gradient-to-r from-theme-200 to-theme-100 opacity-60 blur-md" />
            {activeAgent.id === "ruyi-assistant" ? (
              <img
                src={RUYI_ASSISTANT_AVATAR}
                alt={activeAgent.name}
                className="relative h-20 w-20 rounded-full border-4 border-white object-cover shadow-xl dark:border-[var(--ui-border)]"
              />
            ) : activeAgent.avatarSrc ? (
              <img
                src={activeAgent.avatarSrc}
                alt={activeAgent.name}
                className="relative h-20 w-auto max-w-none object-contain"
              />
            ) : (
              <div className="relative flex h-20 w-20 items-center justify-center rounded-full border-4 border-white bg-gradient-to-br from-theme-500 to-theme-700 shadow-xl dark:border-[var(--ui-border)]">
                <RuyiAgentIcon agent={activeAgent} size={34} />
              </div>
            )}
          </div>
          <h1 className="mb-2 text-2xl font-bold text-[var(--ui-text-title)] md:text-3xl">
            你好，{ownerName}
          </h1>
          {/* min-h-12（两行）：问候语行数不同会导致下方内容整体错位——预留两行高度保证对话框起点一致 */}
          <p className="max-w-xl min-h-12 text-sm leading-6 text-[var(--ui-text-body)]">
            {activeAgent.greeting}
          </p>
        </div>

        {/* 插件 tab 槽位：恒渲染、同位置同高度——如意助手显示插件胶囊（sticky 吸顶），
            其余智能体渲染同尺寸透明占位，保证对话框起点跨智能体完全一致（V7.1：插件仅如意助手可用） */}
        <div
          ref={pluginTabsRef}
          className={`sticky top-0 z-10 -mx-2 mb-3 flex justify-center rounded-xl px-2 py-2 ${
            isRuyiAssistant ? "bg-white/95 shadow-sm backdrop-blur dark:bg-gray-900/95" : ""
          }`}
          data-requirement-id="ruyi-home-plugin-tabs"
        >
          {isRuyiAssistant ? (
            <RuyiPluginBar
              capabilities={capabilities}
              activePluginId={activeCapability?.id ?? null}
              onSelect={onSelectCapability}
            />
          ) : (
            <div className="h-[30px] w-full" aria-hidden="true" />
          )}
        </div>

        {/* 统一对话输入容器（输入 + 已选插件配置一体化；插件选择在上方 tab）
            V7.2：插件配置面板仅如意助手可激活——其余智能体恒传 null，保证对话框结构与如意助手一致 */}
        <RuyiConversationComposer
          activePlugin={isRuyiAssistant ? activeCapability ?? null : null}
          onSelectPlugin={onSelectCapability}
          input={input}
          onInputChange={onInputChange}
          onSend={onSend}
          onSubmitPlugin={(submission) => onSubmitCapability?.(submission)}
          onUploadAttachment={onUploadAttachment}
          attachments={attachments}
          onRemoveAttachment={onRemoveAttachment}
          panelDrafts={panelDrafts}
          onPanelDraftChange={onPanelDraftChange}
          submitting={capabilitySubmitting}
          placeholder={activeAgent.promptPlaceholder}
        />

        {/* 推荐问题（简短、非插件；点击填入输入框）；V7.1：工具选中后隐藏（"试试这样问"仅用于自由问答态） */}
        {!isPluginActive && (
          <div className="mt-5" data-requirement-id="ruyi-quick-prompts">
            <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-[var(--ui-text-weak)]">
              <Sparkles size={12} className="text-theme-500" />
              试试这样问
            </div>
            <div className="flex flex-wrap gap-2">
              {suggestedPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => onInputChange(prompt)}
                  className="rounded-full border border-[var(--ui-border)] bg-[var(--ui-surface-card)] px-3 py-1.5 text-xs font-medium text-[var(--ui-text-body)] transition-colors hover:border-theme-200 hover:bg-theme-50 hover:text-theme-700 dark:hover:border-theme-800 dark:hover:bg-theme-900/30 dark:hover:text-theme-300"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
