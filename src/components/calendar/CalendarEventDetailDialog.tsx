import { useEffect, useState } from 'react';
import { Pencil, Trash2, X } from 'lucide-react';
import Modal from '../interaction/Modal';
import ScheduleDetailDialog, {
  CheckInHeaderButton,
  HeaderIconButton,
  formatScheduleTimeText,
  type ScheduleDetailField,
  type ScheduleDetailParticipant,
} from '../detail/ScheduleDetailDialog';
import {
  ScheduleOnlineMeetingCard,
  ScheduleRespondFooter,
  ScheduleStatusNotice,
  meetingStatusOf,
} from '../detail/ScheduleMeetingExtras';
import { useMeetingStore } from '../../store/meetingStore';
import { detailProfileOf, type CalendarEventRecord } from '../../store/meetingStore';
import { openScheduleTaskWindow } from '../../utils/taskWindow';

interface Props {
  event: CalendarEventRecord;
  onClose: () => void;
  /** 删除成功后由父级清空选中态 */
  onDeleted?: (eventId: string) => void;
}

/** 日程标题：休假类取子类型（如「因公外出」），其余取事件标题 */
function detailTitleOf(event: CalendarEventRecord): string {
  return detailProfileOf(event) === 'leave' ? (event.leaveType || event.title) : event.title;
}

/**
 * PC 客户端日程详情弹框。
 * 与 Web 门户日程详情共用同一套骨架与业务区块（ScheduleDetailDialog + ScheduleMeetingExtras）：
 * 头部 签到/编辑/删除/关闭、休假档、线上会议卡、状态标签/提示条、参与回复 footer 双端一致。
 */
export default function CalendarEventDetailDialog({ event, onClose, onDeleted }: Props) {
  const meetings = useMeetingStore((state) => state.meetings);
  const removeCalendarEvent = useMeetingStore((state) => state.removeCalendarEvent);
  const [confirming, setConfirming] = useState(false);
  const [extrasLocked, setExtrasLocked] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 2400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const profile = detailProfileOf(event);
  const isLeave = profile === 'leave';
  const title = detailTitleOf(event);

  // 会议中心联动日程：事件缺详情字段时从关联会议记录取（参会人含回复状态、会议室、提醒、周期、描述）
  const linkedMeeting = event.meetingId ? meetings.find((meeting) => meeting.id === event.meetingId) : undefined;
  const organizer = event.organizer ?? linkedMeeting?.organizer;
  const creator = event.creator ?? linkedMeeting?.creator ?? linkedMeeting?.organizer;
  const room = event.room ?? linkedMeeting?.roomId;
  const meetingLevel = event.meetingLevel ?? linkedMeeting?.meetingLevel;
  const reminder = event.reminder ?? linkedMeeting?.reminder;
  const repeatRule = event.repeatRule ?? linkedMeeting?.repeatRule;
  const repeatEndDate = linkedMeeting?.repeatEndDate;
  const description = event.description ?? linkedMeeting?.description;
  const participants: ScheduleDetailParticipant[] = event.participants ?? (linkedMeeting
    ? linkedMeeting.participants.map((name) => {
        const response = linkedMeeting.participantStatus?.[name]?.response;
        return { name, response: response ?? 'pending' as const };
      })
    : []);

  const persons = [
    ...(!isLeave && organizer ? [{ label: '召集人', name: organizer }] : []),
    ...(creator ? [{ label: '创建人', name: creator }] : []),
  ];
  const fields: ScheduleDetailField[] = [
    { label: '会议室', value: room },
    ...(!room && event.location ? [{ label: '地点', value: event.location }] : []),
    { label: '会议类型', value: meetingLevel },
    { label: isLeave ? '提醒' : '会议提醒', value: reminder },
    { label: '周期', value: repeatRule },
    { label: '周期结束日期', value: repeatEndDate },
  ];

  const timeText = formatScheduleTimeText(event.date, event.startTime, event.endTime, isLeave);
  const hasOnlineMeeting = Boolean(
    linkedMeeting
    && (linkedMeeting.onlineMeetingType === 'ruyi' || linkedMeeting.onlineMeetingType === 'external'),
  );

  /** 签到：原型演示，仅提示已导出，不做真实下载 */
  const handleExportCheckIn = () => setToast('签到明细.xlsx 已导出');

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
    <>
      <ScheduleDetailDialog
        requirementId="calendar-event-detail"
        title={title}
        status={meetingStatusOf(linkedMeeting)}
        timeText={timeText}
        persons={persons}
        participants={participants}
        participantLimit={9}
        fields={fields}
        description={description}
        leadingSection={linkedMeeting && hasOnlineMeeting ? (
          <ScheduleOnlineMeetingCard
            meeting={linkedMeeting}
            title={title}
            timeText={timeText}
            organizer={organizer}
            event={event}
            onLockChange={setExtrasLocked}
            onToast={setToast}
          />
        ) : undefined}
        extraSections={<ScheduleStatusNotice meeting={linkedMeeting} />}
        footer={<ScheduleRespondFooter meeting={linkedMeeting} onToast={setToast} />}
        closeOnBackdrop={!confirming && !extrasLocked}
        escapeDisabled={confirming || extrasLocked}
        onClose={onClose}
        actions={(
          <>
            {!isLeave && <CheckInHeaderButton onClick={handleExportCheckIn} />}
            {!isLeave && <HeaderIconButton title="编辑" onClick={handleEdit}><Pencil size={16} /></HeaderIconButton>}
            {!isLeave && <HeaderIconButton title="删除" onClick={() => setConfirming(true)}><Trash2 size={16} /></HeaderIconButton>}
            <HeaderIconButton title="关闭" tone="body" onClick={onClose}><X size={18} strokeWidth={1.75} /></HeaderIconButton>
          </>
        )}
      />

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
        <div className="fixed left-1/2 top-16 z-[130] -translate-x-1/2 rounded-lg bg-gray-900 px-5 py-3 text-sm text-white shadow-xl">
          {toast}
        </div>
      )}
    </>
  );
}
