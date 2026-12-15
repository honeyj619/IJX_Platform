import { useEffect, useMemo, useState } from 'react';
import { Pencil, Trash2, X } from 'lucide-react';
import { useMeetingStore, detailProfileOf, type CalendarEventRecord, type MeetingRecord } from '../../store/meetingStore';
import { openScheduleTaskWindow } from '../../utils/taskWindow';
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

export interface PortalScheduleTarget {
  eventId?: string;
  meetingId?: string;
}

interface Props {
  target: PortalScheduleTarget;
  onClose: () => void;
}

/**
 * PC Web 门户日程 / 会议详情弹框。
 * 与 PC 客户端日程详情共用同一套骨架与业务区块（ScheduleDetailDialog + ScheduleMeetingExtras）：
 * 头部 签到/编辑/删除/关闭、休假档、线上会议卡、状态标签/提示条、参与回复 footer 双端一致。
 */
export default function PortalScheduleDetailDialog({ target, onClose }: Props) {
  const calendarEvents = useMeetingStore((state) => state.calendarEvents);
  const meetings = useMeetingStore((state) => state.meetings);
  const removeCalendarEvent = useMeetingStore((state) => state.removeCalendarEvent);

  const [confirming, setConfirming] = useState(false);
  const [extrasLocked, setExtrasLocked] = useState(false);
  const [toast, setToast] = useState('');

  const event = useMemo<CalendarEventRecord | undefined>(
    () => (target.eventId ? calendarEvents.find((item) => item.id === target.eventId) : undefined),
    [calendarEvents, target.eventId],
  );
  const meeting = useMemo<MeetingRecord | undefined>(() => {
    const meetingId = target.meetingId ?? event?.meetingId;
    return meetingId ? meetings.find((item) => item.id === meetingId) : undefined;
  }, [event?.meetingId, meetings, target.meetingId]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 2400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!event && !meeting) onClose();
  // 仅在目标失效时关闭，避免 store 更新触发重复关闭
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(event), Boolean(meeting)]);

  if (!event && !meeting) return null;

  const isLeave = event ? detailProfileOf(event) === 'leave' : false;
  const title = event ? (isLeave ? (event.leaveType || event.title) : event.title) : meeting?.title ?? '';
  const date = event?.date ?? meeting?.scheduledStart.slice(0, 10) ?? '';
  const startTime = event?.startTime ?? (meeting ? meeting.scheduledStart.slice(11, 16) : undefined);
  const endTime = event?.endTime ?? (meeting ? meeting.scheduledEnd.slice(11, 16) : undefined);
  const timeText = formatScheduleTimeText(date, startTime, endTime, isLeave);
  const organizer = event?.organizer ?? meeting?.organizer;
  const creator = event?.creator ?? meeting?.creator ?? meeting?.organizer;

  const participantNames = meeting?.participants ?? event?.participants?.map((item) => item.name) ?? [];
  const participants: ScheduleDetailParticipant[] = participantNames.map((name) => {
    const response = meeting?.participantStatus?.[name]?.response
      ?? event?.participants?.find((item) => item.name === name)?.response
      ?? 'pending';
    return { name, response };
  });

  const room = meeting?.roomId ?? event?.room ?? meeting?.location ?? event?.location;
  const meetingLevel = meeting?.meetingLevel ?? event?.meetingLevel;
  const reminder = meeting?.reminder ?? event?.reminder;
  const repeatRule = meeting?.repeatRule ?? event?.repeatRule;
  const repeatEndDate = meeting?.repeatEndDate;

  const fields: ScheduleDetailField[] = [
    { label: '会议室', value: room },
    { label: '会议类型', value: meetingLevel },
    { label: isLeave ? '提醒' : '会议提醒', value: reminder },
    { label: '周期', value: repeatRule },
    { label: '周期结束日期', value: repeatEndDate },
  ];

  /** 签到：原型演示，仅提示已导出，不做真实下载 */
  const handleExportCheckIn = () => setToast('签到明细.xlsx 已导出');

  /** 编辑复用既有子窗口：会议类进会议编辑窗口，其余进日程编辑窗口（完成后经 returnTo 回到门户） */
  const handleEdit = () => {
    if (event?.meetingId) {
      openScheduleTaskWindow({ mode: 'meeting', action: 'edit', id: event.meetingId });
    } else if (event) {
      openScheduleTaskWindow({ mode: 'calendar', action: 'edit', id: event.id });
    }
    onClose();
  };

  /** 删除后弹框稍候关闭，让「日程已删除」toast 有机会展示 */
  const handleDelete = () => {
    if (!event) return;
    removeCalendarEvent(event.id);
    setConfirming(false);
    setToast('日程已删除');
    window.setTimeout(() => {
      onClose();
    }, 1000);
  };

  return (
    <>
      <ScheduleDetailDialog
        requirementId="portal-schedule-detail"
        title={title}
        status={meetingStatusOf(meeting)}
        timeText={timeText}
        persons={[
          ...(!isLeave && organizer ? [{ label: '召集人', name: organizer }] : []),
          ...(creator ? [{ label: '创建人', name: creator }] : []),
        ]}
        participants={participants}
        participantLimit={9}
        fields={fields}
        description={event?.description ?? meeting?.description}
        leadingSection={meeting && (meeting.onlineMeetingType === 'ruyi' || meeting.onlineMeetingType === 'external')
          ? (
            <ScheduleOnlineMeetingCard
              meeting={meeting}
              title={title}
              timeText={timeText}
              organizer={organizer}
              event={event}
              onLockChange={setExtrasLocked}
              onToast={setToast}
            />
          )
          : undefined}
        extraSections={<ScheduleStatusNotice meeting={meeting} />}
        footer={<ScheduleRespondFooter meeting={meeting} onToast={setToast} />}
        widthClassName="max-w-[680px]"
        escapeDisabled={confirming || extrasLocked}
        closeOnBackdrop={!confirming && !extrasLocked}
        onClose={onClose}
        actions={(
          <>
            {!isLeave && event && <CheckInHeaderButton onClick={handleExportCheckIn} />}
            {!isLeave && event && (
              <HeaderIconButton title="编辑" onClick={handleEdit}><Pencil size={16} /></HeaderIconButton>
            )}
            {!isLeave && event && (
              <HeaderIconButton title="删除" onClick={() => setConfirming(true)}><Trash2 size={16} /></HeaderIconButton>
            )}
            <HeaderIconButton title="关闭" tone="body" onClick={onClose}><X size={18} strokeWidth={1.75} /></HeaderIconButton>
          </>
        )}
      />

      {toast && (
        <div className="fixed left-1/2 top-16 z-[130] -translate-x-1/2 rounded-lg bg-gray-900 px-5 py-3 text-sm text-white shadow-xl">
          {toast}
        </div>
      )}

      {confirming && event && (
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
                className="flex h-10 min-w-[80px] items-center justify-center rounded-lg border border-gray-200 bg-white px-4 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="flex h-10 min-w-[80px] items-center justify-center rounded-lg bg-theme-500 px-4 text-sm font-medium text-white hover:bg-theme-600"
              >
                删除
              </button>
            </div>
          )}
        >
          <div className="px-6 py-5 text-sm leading-6 text-gray-600">
            确认删除「{title}」？删除后不可恢复。
          </div>
        </Modal>
      )}
    </>
  );
}
