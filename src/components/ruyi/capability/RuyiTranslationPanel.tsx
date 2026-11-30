import { Paperclip } from "lucide-react";
import { translationSourceLanguages, translationTargetLanguages, translationTones } from "../../../data/ruyiToolPanel";

/** 智能翻译面板：待翻译内容 + 源语言 + 目标语言 + 翻译语气；提交后在对话中直接返回结果，不进入工作台 */

export interface TranslationPanelState {
  sourceText: string;
  /** V3.1：源语言 */
  sourceLanguage: string;
  targetLanguage: string;
  tone: string;
}

export function createInitialTranslationPanelState(): TranslationPanelState {
  return {
    sourceText: "",
    sourceLanguage: translationSourceLanguages[0],
    targetLanguage: translationTargetLanguages[0],
    tone: translationTones[0],
  };
}

const control =
  "h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-theme-200 dark:border-gray-600 dark:bg-gray-700 dark:text-white";

interface RuyiTranslationPanelProps {
  variant: "compact" | "full";
  translationState: TranslationPanelState;
  onTranslationChange: (patch: Partial<TranslationPanelState>) => void;
}

export default function RuyiTranslationPanel({ translationState, onTranslationChange }: RuyiTranslationPanelProps) {
  return (
    <div
      className="space-y-4"
      data-requirement-id="ruyi-translation-tool-panel"
    >
      {/* V7.1：翻译面板去掉"待翻译内容"输入——文本直接写在上方输入框，文件翻译通过输入框旁的附件按钮上传 */}
      <div className="flex items-start gap-2 rounded-lg border border-dashed border-theme-200 bg-theme-50/60 px-3 py-2.5 dark:border-theme-800 dark:bg-theme-900/20">
        <Paperclip size={14} className="mt-0.5 flex-shrink-0 text-theme-500" />
        <p className="text-xs leading-5 text-[#606266] dark:text-[#cfd3dc]">
          文件翻译：点击输入框右侧的<span className="font-semibold text-theme-700 dark:text-theme-300"> 回形针按钮 </span>上传文档（docx/pdf/pptx/xlsx 等），选择语言后发送即可翻译文件；短文本可直接粘贴在上方输入框。
        </p>
      </div>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <label className="block">
          <span className="mb-1 block text-sm text-gray-500 dark:text-gray-400">源语言</span>
          <select
            value={translationState.sourceLanguage}
            onChange={(e) => onTranslationChange({ sourceLanguage: e.target.value })}
            className={control}
          >
            {translationSourceLanguages.map((lang) => (
              <option key={lang} value={lang}>{lang}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-gray-500 dark:text-gray-400">目标语言</span>
          <select
            value={translationState.targetLanguage}
            onChange={(e) => onTranslationChange({ targetLanguage: e.target.value })}
            className={control}
          >
            {translationTargetLanguages.map((lang) => (
              <option key={lang} value={lang}>{lang}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-gray-500 dark:text-gray-400">翻译语气</span>
          <select
            value={translationState.tone}
            onChange={(e) => onTranslationChange({ tone: e.target.value })}
            className={control}
          >
            {translationTones.map((tone) => (
              <option key={tone} value={tone}>{tone}</option>
            ))}
          </select>
        </label>
      </div>
      <p className="text-xs leading-5 text-gray-400">点击对话框发送后，译文直接在对话中返回。</p>
    </div>
  );
}
