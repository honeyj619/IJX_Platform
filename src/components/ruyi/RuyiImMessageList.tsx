import RuyiScheduleMessage from './RuyiScheduleMessage';
import ChatMessageRow from '../messages/ChatMessageRow';
import assistantAvatar from '../../assets/ruyi-assistant-avatar.png';
import type { RuyiMessage, RuyiMessageActionType } from "../../types/ruyi";
import { useRuyiStore } from "../../store/ruyiStore";
import { getRuyiResultDisplayTitle, canOpenRuyiResult } from "../../utils/ruyiResultPresentation";
import { Loader2 } from "lucide-react";
import RuyiCapabilitySummary from "./capability/RuyiCapabilitySummary";
import RuyiImCard from './RuyiImCard';
import type { RuyiMessageAction } from '../../types/ruyi';
import RuyiMessageToolbar from './RuyiMessageToolbar';
import RuyiMessageBusinessActions from './RuyiMessageBusinessActions';

/** V3.3：日期分组标签——今天 / 昨天 / YYYY年M月D日 */
function formatDayLabel(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (sameDay(d, now)) return '今天';
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(d, yesterday)) return '昨天';
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

/** 分组结果：按自然日切分（保持原顺序） */
function groupByDay(messages: RuyiMessage[]): Array<{ label: string; messages: RuyiMessage[] }> {
  const groups: Array<{ label: string; messages: RuyiMessage[] }> = [];
  for (const message of messages) {
    const label = formatDayLabel(message.createdAt);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.messages.push(message);
    else groups.push({ label, messages: [message] });
  }
  return groups;
}

interface RuyiImMessageListProps {
  messages: RuyiMessage[];
  onAction: (type: RuyiMessageActionType, message: RuyiMessage, payload?: Record<string, unknown>) => void;
}

export default function RuyiImMessageList({ messages, onAction }: RuyiImMessageListProps) {
  if (messages.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center text-sm text-gray-400">
        在下方输入框中向如意助手提问
      </div>
    );
  }

  return (
    <div
      className="space-y-6"
      data-requirement-id="ruyi-im-capability-showcase"
    >
      {groupByDay(messages).map((group) => (
        <div key={group.label} className="space-y-6">
          {/* 日期分隔条 */}
          <div className="flex justify-center py-1">
            <span className="rounded-full bg-gray-100 px-3 py-0.5 text-[11px] text-gray-500 dark:bg-gray-800 dark:text-gray-400">
              {group.label}
            </span>
          </div>
          {group.messages.map((message) => (
            <RuyiImMessageBubble key={message.id} message={message} onAction={onAction} />
          ))}
        </div>
      ))}
    </div>
  );
}

function RuyiImMessageBubble({
  message,
  onAction,
}: {
  message: RuyiMessage;
  onAction: (type: RuyiMessageActionType, message: RuyiMessage, payload?: Record<string, unknown>) => void;
}) {
  const result = message.resultId ? useRuyiStore.getState().getResultById(message.resultId) : null;

  // V3.5：业务动作（契约校验）+ 通用功能条（compact，常驻完成态回复）
  const renderActions = () => {
    return (
      <>
        <RuyiMessageBusinessActions
          message={message}
          compact
          onAction={(type, msg, payload) => onAction(type, msg, payload as Record<string, unknown> | undefined)}
        />
        <RuyiMessageToolbar
          message={message}
          compact
          onAction={(type, msg, payload) => onAction(type, msg, payload as Record<string, unknown> | undefined)}
        />
      </>
    );
  };

  // V8.2：消息不展示时间（所有消息）；业务动作（前往xxx继续创作等）渲染进气泡内，通用功能条保留在气泡外
  const assistant = { avatar: assistantAvatar, name: '如意助手' };
  const textClass = 'p-3 whitespace-pre-line text-sm leading-relaxed [overflow-wrap:anywhere]';

  if (message.sender === 'user') {
    return (
      <ChatMessageRow {...assistant} isMe>
        <div className={textClass}>
          {message.content}
          {message.capabilitySubmission && <RuyiCapabilitySummary submission={message.capabilitySubmission} />}
        </div>
      </ChatMessageRow>
    );
  }

  if (message.kind === 'loading') {
    return (
      <ChatMessageRow {...assistant}>
        <div className={`flex items-center gap-2 ${textClass}`}>
          <Loader2 size={14} className="shrink-0 animate-spin text-theme-600" />
          {message.content}
        </div>
      </ChatMessageRow>
    );
  }

  if (message.kind === "capability-status") {
    return (
      <div className="flex justify-center">
        <span className="rounded-full bg-gray-100 px-3 py-1 text-[11px] text-gray-500 dark:bg-gray-800 dark:text-gray-400">
          {message.content}
        </span>
      </div>
    );
  }

  if (message.kind === "error") {
    return (
      <div className="flex justify-center">
        <div className="max-w-[80%] rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-900/20 dark:text-red-200">
          {message.content}
        </div>
      </div>
    );
  }

  const toolbar = <RuyiMessageToolbar message={message} compact onAction={(type, msg, payload) => onAction(type, msg, payload)} />;

  if (message.scheduleForm || message.scheduleResult) {
    return <RuyiScheduleMessage message={message} footer={renderActions()} />;
  }

  if (message.kind === "result" && result) {
    const available = canOpenRuyiResult(result);
    const preview = () => onAction('preview-result', message);
    return (
      <RuyiImCard title={getRuyiResultDisplayTitle(result)} footer={renderActions()}
        content={available ? message.content : '该成果已被删除'}
        open={available ? preview : undefined}
        actions={available ? [{ label: '预览成果', run: preview }] : []} />
    );
  }

  if (message.kind === "confirmation" || message.kind === "resume-task") {
    const resume = message.kind === "resume-task";
    const actions: RuyiMessageAction[] = resume ? [{ type: 'resume-task', label: '继续' }]
      : message.actions?.length ? message.actions : [
        { type: 'confirm-task', label: '确认' },
        { type: 'modify-task', label: '修改' },
        { type: 'cancel-task', label: '取消' },
      ];
    const [first, ...lines] = message.content.split('\n');
    return (
      <RuyiImCard title={lines.length ? first.replace(/[：:]$/, '') : resume ? '继续任务' : '确认任务'}
        content={lines.length ? lines.join('\n') : first} footer={toolbar}
        actions={actions.map(action => ({
          label: action.disabled && action.completedLabel ? action.completedLabel : action.label,
          disabled: action.disabled,
          run: () => onAction(action.type, message),
        }))} />
    );
  }

  if (message.businessCard) {
    const card = message.businessCard;
    return <RuyiImCard title={card.title} card={card} footer={renderActions()} />;
  }

  return (
    <ChatMessageRow {...assistant} footer={<RuyiMessageToolbar message={message} compact onAction={(type, msg, payload) => onAction(type, msg, payload)} />}>
      <div className={textClass}>
        {message.content}
        {message.sourceLabel && message.sourceHref && (
          <div className="mt-1 text-xs text-gray-400">
            来源：<span className="text-theme-600 dark:text-theme-300">{message.sourceLabel}</span>
          </div>
        )}
        {/* V8.2：业务动作（前往xxx继续创作/进入工作台等）渲染在气泡内部 */}
        <RuyiMessageBusinessActions
          message={message}
          compact
          onAction={(type, msg, payload) => onAction(type, msg, payload as Record<string, unknown> | undefined)}
        />
      </div>
    </ChatMessageRow>
  );
}
