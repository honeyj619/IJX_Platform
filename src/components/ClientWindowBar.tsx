import { Minus, Square, X } from 'lucide-react';

type ClientWindowBarProps = {
  /** macOS 演示模式：交通灯在左；Windows 为右侧窗口控制 */
  platform?: 'windows' | 'macos';
};

/**
 * PC 客户端原生标题栏模拟：
 * - 右侧：最小化/最大化/关闭（仅提示原生能力，不真实关闭浏览器）；
 * - 标题栏帮助入口已下线，帮助与反馈统一由左侧用户菜单与右侧悬浮栏承担。
 */
export default function ClientWindowBar({ platform = 'windows' }: ClientWindowBarProps) {
  return (
    <div className="relative flex h-9 shrink-0 items-center gap-2 px-3 select-none">
      {/* macOS 演示：左侧交通灯 */}
      {platform === 'macos' && (
        <div className="flex items-center gap-2">
          <button type="button" title="关闭（演示）" onClick={() => window.alert('演示环境：关闭窗口能力由真实客户端提供')} className="h-3 w-3 rounded-full bg-[#ff5f57]" />
          <button type="button" title="最小化（演示）" onClick={() => window.alert('演示环境：最小化能力由真实客户端提供')} className="h-3 w-3 rounded-full bg-[#febc2e]" />
          <button type="button" title="最大化（演示）" onClick={() => window.alert('演示环境：最大化能力由真实客户端提供')} className="h-3 w-3 rounded-full bg-[#28c840]" />
        </div>
      )}

      {/* 左侧占位（标题栏透明融入页面） */}
      <div className="min-w-0 flex-1" />

      {/* 窗口控制（Windows 右侧布局；macOS 已在左侧交通灯） */}
      {platform === 'windows' && (
        <div className="flex items-center">
          <button type="button" title="最小化（演示）" onClick={() => window.alert('演示环境：最小化能力由真实客户端提供')} className="flex h-6 w-8 items-center justify-center text-[var(--ui-text-body)] hover:bg-[var(--ui-surface-selected)]"><Minus size={13} /></button>
          <button type="button" title="最大化（演示）" onClick={() => window.alert('演示环境：最大化能力由真实客户端提供')} className="flex h-6 w-8 items-center justify-center text-[var(--ui-text-body)] hover:bg-[var(--ui-surface-selected)]"><Square size={11} /></button>
          <button type="button" title="关闭（演示）" onClick={() => window.alert('演示环境：关闭窗口能力由真实客户端提供')} className="flex h-6 w-8 items-center justify-center text-[var(--ui-text-body)] hover:bg-red-500 hover:text-white"><X size={14} /></button>
        </div>
      )}
    </div>
  );
}
