import { useEffect, useState } from 'react';
import { Check, Pencil, Trash2, X } from 'lucide-react';
import Modal from '../interaction/Modal';
import { getPersonAvatar } from '../../data/people';
import { useMeetingStore } from '../../store/meetingStore';
import { detailProfileOf, type CalendarEventRecord, type EventParticipant } from '../../store/meetingStore';
import { openScheduleTaskWindow } from '../../utils/taskWindow';

interface Props {
  event: CalendarEventRecord;
  onClose: () => void;
  /** 删除成功后由父级清空选中态 */
  onDeleted?: (eventId: string) => void;
}

const WEEKDAY_LABELS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

/** 个人日程/会议：M月D日(周E) HH:mm-HH:mm；休假：M月D日 (周E) HH:mm - HH:mm；无时间为全天 */
function formatEventTime(event: CalendarEventRecord): string {
  const [year, month, day] = event.date.split('-').map(Number);
  const weekday = WEEKDAY_LABELS[new Date(year, month - 1, day)?.getDay() ?? 0];
  const monthDay = `${month}月${day}日`;
  if (!event.startTime || !event.endTime) {
    return event.category === 'leave' ? `${monthDay} (${weekday}) 全天` : `${monthDay}(${weekday}) 全天`;
  }
  return event.category === 'leave'
    ? `${monthDay} (${weekday}) ${event.startTime} - ${event.endTime}`
    : `${monthDay}(${weekday}) ${event.startTime}-${event.endTime}`;
}

/** 日程标题：休假类取子类型（如「因公外出」），其余取事件标题 */
function detailTitleOf(event: CalendarEventRecord): string {
  return detailProfileOf(event) === 'leave' ? (event.leaveType || event.title) : event.title;
}

/** 头部图标按钮：热区 36px（同 MeetingDetailDialog），hover 底色 + 图标转标题色 */
function HeaderIconButton({ title, onClick, children, tone = 'weak' }: {
  title: string;
  onClick: () => void;
  children: React.ReactNode;
  tone?: 'weak' | 'body';
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
        tone === 'weak'
          ? 'text-[var(--ui-text-weak)]'
          : 'text-[var(--ui-text-body)]'
      } hover:bg-[var(--ui-surface-selected)] hover:text-[var(--ui-text-title)]`}
    >
      {children}
    </button>
  );
}

/** 自定义头部：标题 16/600（UI §5.1.6 Modal 标题基线）+ 时间行 13px + 右上操作区 */
function DetailHeader({ event, onSignIn, onEdit, onDelete, onClose }: {
  event: CalendarEventRecord;
  onSignIn: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const isLeave = detailProfileOf(event) === 'leave';
  const title = detailTitleOf(event);
  return (
    <div className="shrink-0 border-b border-[var(--ui-border)] px-6 pb-4 pt-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-xl font-semibold leading-6 text-[var(--ui-text-title)]" title={title}>{title}</h2>
          <p className="mt-1.5 text-sm leading-5 text-[var(--ui-text-body)]">{formatEventTime(event)}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {!isLeave && (
            <HeaderIconButton title="签到" onClick={onSignIn}>
              <span className="flex h-5 w-5 items-center justify-center rounded-full border-[1.5px] text-2xs leading-none">签</span>
            </HeaderIconButton>
          )}
          {!isLeave && (
            <HeaderIconButton title="编辑" onClick={onEdit}>
              <Pencil size={16} />
            </HeaderIconButton>
          )}
          {!isLeave && (
            <HeaderIconButton title="删除" onClick={onDelete}>
              <Trash2 size={16} />
            </HeaderIconButton>
          )}
          <HeaderIconButton title="关闭" tone="body" onClick={onClose}>
            <X size={18} strokeWidth={1.75} />
          </HeaderIconButton>
        </div>
      </div>
    </div>
  );
}

/** 字段行：标签 14/600、值 14/400（UI §5.1.4 字段标签基线）；值为空整行隐藏 */
function FieldRow({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return (
    <div className="flex h-9 items-center">
      <dt className="w-[120px] shrink-0 text-base font-semibold text-[var(--ui-text-title)]">{label}</dt>
      <dd className="min-w-0 flex-1 truncate text-base text-[var(--ui-text-body)]" title={value}>{value}</dd>
    </div>
  );
}

/** 人员行（召集人/创建人）：36px 头像 + 姓名，行间留 10px 呼吸间距 */
function PersonRow({ label, name }: { label: string; name: string }) {
  return (
    <div className="flex h-9 items-center">
      <dt className="w-[120px] shrink-0 text-base font-semibold text-[var(--ui-text-title)]">{label}</dt>
      <dd className="flex items-center">
        <img src={getPersonAvatar(name)} alt={name} className="h-9 w-9 shrink-0 rounded-full object-cover" />
        <span className="ml-3 text-base text-[var(--ui-text-body)]">{name}</span>
      </dd>
    </div>
  );
}

/** 参与者单元格：36px 头像 + 右下角回复状态角标（16px，2px 白描边） */
function EventPerson({ participant }: { participant: EventParticipant }) {
  const badgeClass = participant.response === 'accepted'
    ? 'bg-emerald-500'
    : participant.response === 'declined'
      ? 'bg-red-500'
      : 'bg-[var(--ui-brand-accent)]';
  return (
    <div className="flex items-center">
      <div className="relative shrink-0">
        <img src={getPersonAvatar(participant.name)} alt={participant.name} className="h-9 w-9 rounded-full object-cover" />
        <span className={`absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full text-white ring-2 ring-white ${badgeClass}`}>
          {participant.response === 'accepted' && <Check size={9} strokeWidth={3} />}
          {participant.response === 'declined' && <X size={10} strokeWidth={2.5} />}
          {participant.response === 'pending' && <span className="text-[9px] font-bold leading-none">?</span>}
        </span>
      </div>
      <span className="ml-2 truncate text-base text-[var(--ui-text-body)]">{participant.name}</span>
    </div>
  );
}

export default function CalendarEventDetailDialog({ event, onClose, onDeleted }: Props) {
  const meetings = useMeetingStore((state) => state.meetings);
  const removeCalendarEvent = useMeetingStore((state) => state.removeCalendarEvent);
  const [confirming, setConfirming] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 2200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const profile = detailProfileOf(event);
  const title = detailTitleOf(event);

  // 会议中心联动日程：事件缺详情字段时从关联会议记录取（参会人含回复状态、会议室、提醒、周期、描述）
  const linkedMeeting = event.meetingId ? meetings.find((meeting) => meeting.id === event.meetingId) : undefined;
  const organizer = event.organizer ?? linkedMeeting?.organizer;
  const creator = event.creator ?? linkedMeeting?.creator ?? linkedMeeting?.organizer;
  const room = event.room ?? linkedMeeting?.roomId;
  const reminder = event.reminder ?? linkedMeeting?.reminder;
  const repeatRule = event.repeatRule ?? linkedMeeting?.repeatRule;
  const description = event.description ?? linkedMeeting?.description;
  const participants = event.participants ?? (linkedMeeting
    ? linkedMeeting.participants.map((name) => {
        const response = linkedMeeting.participantStatus?.[name]?.response;
        return { name, response: response === 'accepted' || response === 'declined' ? response : 'pending' as const };
      })
    : []);
  const acceptedCount = participants.filter((p) => p.response === 'accepted').length;
  const declinedCount = participants.filter((p) => p.response === 'declined').length;
  const pendingCount = participants.filter((p) => p.response === 'pending').length;

  /** 编辑仍走既有子窗口：会议类进会议编辑窗口，其余进日程编辑窗口 */
  const handleEdit = () => {
    if (event.meetingId) {
      openScheduleTaskWindow({ mode: 'meeting', action: 'edit', id: event.meetingId });
    } else {
      openScheduleTaskWindow({ mode: 'calendar', action: 'edit', id: event.id });
    }
    onClose();
  };

  /** 删除后弹框稍候关闭，让「日程已删除」toast 有机会展示 */
  const handleDelete = () => {
    removeCalendarEvent(event.id);
    setConfirming(false);
    setToast('日程已删除');
    window.setTimeout(() => {
      onDeleted?.(event.id);
      onClose();
    }, 1000);
  };

  return (
    <div data-requirement-id="calendar-event-detail">
      <Modal
        open
        title={title}
        onClose={onClose}
        widthClassName="max-w-[640px]"
        closeOnBackdrop={!confirming}
        escapeDisabled={confirming}
        header={(
          <DetailHeader
            event={event}
            onSignIn={() => setToast('暂无签到信息')}
            onEdit={handleEdit}
            onDelete={() => setConfirming(true)}
            onClose={onClose}
          />
        )}
        footer={profile === 'leave' ? <div className="h-0" /> : undefined}
      >
        <div className="px-6 pb-8 pt-5">
          <dl className="space-y-5">
            {(profile !== 'leave' && organizer || creator) && (
              <div className="space-y-2.5">
                {profile !== 'leave' && organizer && <PersonRow label="召集人" name={organizer} />}
                {creator && <PersonRow label="创建人" name={creator} />}
              </div>
            )}
            {participants.length > 0 && (
              <div>
                <div className="flex h-7 items-center">
                  <dt className="w-[120px] shrink-0 text-base font-semibold text-[var(--ui-text-title)]">参与者</dt>
                  <dd className="min-w-0 flex-1 truncate text-base text-[var(--ui-text-body)]">
                    {`共计${participants.length}位 （${acceptedCount}人接受， ${declinedCount}人拒绝， ${pendingCount}人未回复）`}
                  </dd>
                </div>
                <div className="mt-3 grid grid-cols-[132px_132px_132px] gap-x-2 gap-y-3">
                  {participants.map((participant) => (
                    <EventPerson key={participant.name} participant={participant} />
                  ))}
                </div>
              </div>
            )}
            <div className="space-y-1">
              <FieldRow label="会议室" value={room} />
              <FieldRow label="会议类型" value={event.meetingLevel} />
              <FieldRow label={profile === 'leave' ? '提醒' : '会议提醒'} value={reminder} />
              <FieldRow label="周期" value={repeatRule} />
            </div>
            {description && (
              <div className="flex items-start pt-1">
                <dt className="w-[120px] shrink-0 text-base font-semibold leading-6 text-[var(--ui-text-title)]">描述</dt>
                <dd className="min-w-0 flex-1 whitespace-pre-wrap break-words text-base leading-6 text-[var(--ui-text-body)]">{description}</dd>
              </div>
            )}
          </dl>
        </div>
      </Modal>

      {confirming && (
        <Modal
          open
          title="删除日程"
          onClose={() => setConfirming(false)}
          widthClassName="max-w-[480px]"
          zIndexClassName="z-[120]"
          footer={(
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="flex h-10 min-w-[80px] items-center justify-center rounded-lg border border-[var(--ui-border)] px-4 text-base text-[var(--ui-text-title)] transition-colors hover:bg-[var(--ui-surface-selected)]"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="flex h-10 min-w-[80px] items-center justify-center rounded-lg bg-theme-500 px-4 text-base text-white transition-colors hover:bg-theme-600"
              >
                删除
              </button>
            </div>
          )}
        >
          <div className="px-6 py-5 text-base text-[var(--ui-text-body)]">
            确认删除「{event.title}」？删除后不可恢复。
          </div>
        </Modal>
      )}

      {toast && (
        <div className="fixed right-8 top-20 z-[130] rounded-lg bg-black/75 px-4 py-2.5 text-sm text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
