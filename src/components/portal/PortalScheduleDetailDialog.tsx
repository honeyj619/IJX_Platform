import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Copy, Download, Video, X } from 'lucide-react';
import { MAIN_USER_NAME } from '../../data/people';
import { useMeetingStore, type CalendarEventRecord, type MeetingRecord } from '../../store/meetingStore';
import { isIjxClientInstalled, requestClientMeetingStart, setIjxClientInstalled } from '../../utils/clientLaunch';
import { copyTextToClipboard } from '../../utils/clipboard';
import { buildMeetingInviteText } from '../../utils/meetingInvite';
import Modal from '../interaction/Modal';
import ScheduleDetailDialog, {
  HeaderIconButton,
  formatScheduleTimeText,
  type ScheduleDetailField,
  type ScheduleDetailParticipant,
} from '../detail/ScheduleDetailDialog';

export interface PortalScheduleTarget {
  eventId?: string;
  meetingId?: string;
}

interface Props {
  target: PortalScheduleTarget;
  onClose: () => void;
}

const meetingStatusMeta = {
  scheduled: { label: '待开始', className: 'bg-blue-50 text-blue-700' },
  pending_approval: { label: '审批中', className: 'bg-amber-50 text-amber-700' },
  rejected: { label: '已驳回', className: 'bg-red-50 text-red-700' },
  ongoing: { label: '进行中', className: 'bg-emerald-50 text-emerald-700' },
  ended: { label: '已结束', className: 'bg-gray-100 text-gray-600' },
  cancelled: { label: '已取消', className: 'bg-red-50 text-red-600' },
  expired: { label: '已失效', className: 'bg-gray-100 text-gray-500' },
} as const;

/**
 * PC Web 门户日程 / 会议详情弹框。
 * 复用客户端通用日程详情骨架；会议详情在顶部追加线上会议卡（会议号/密码/复制/发起线上会议）。
 */
export default function PortalScheduleDetailDialog({ target, onClose }: Props) {
  const navigate = useNavigate();
  const calendarEvents = useMeetingStore((state) => state.calendarEvents);
  const meetings = useMeetingStore((state) => state.meetings);
  const respondMeeting = useMeetingStore((state) => state.respondMeeting);

  const [copied, setCopied] = useState(false);
  const [confirmLaunch, setConfirmLaunch] = useState(false);
  const [downloadPrompt, setDownloadPrompt] = useState(false);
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

  const title = event?.title ?? meeting?.title ?? '';
  const date = event?.date ?? meeting?.scheduledStart.slice(0, 10) ?? '';
  const startTime = event?.startTime ?? (meeting ? meeting.scheduledStart.slice(11, 16) : undefined);
  const endTime = event?.endTime ?? (meeting ? meeting.scheduledEnd.slice(11, 16) : undefined);
  const timeText = formatScheduleTimeText(date, startTime, endTime);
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
    { label: '会议提醒', value: reminder },
    { label: '周期', value: repeatRule },
    { label: '周期结束日期', value: repeatEndDate },
  ];

  const isRuyi = meeting?.onlineMeetingType === 'ruyi';
  const isExternal = meeting?.onlineMeetingType === 'external';
  const isOrganizer = Boolean(meeting && meeting.organizer === MAIN_USER_NAME);
  const isScheduled = meeting?.status === 'scheduled';
  const showLaunch = Boolean(meeting && isRuyi && isScheduled && isOrganizer);
  const showOnlineCard = Boolean(meeting && (isRuyi || isExternal));
  const statusMeta = meeting ? meetingStatusMeta[meeting.status] : null;
  const statusNotice = meeting?.status === 'pending_approval'
    ? meeting.approvalNote ?? '会议正在审批，审批通过后将自动确认会议室。'
    : meeting?.status === 'rejected'
      ? meeting.approvalNote ?? '会议审批未通过，请调整会议信息后重新提交。'
      : meeting?.status === 'cancelled'
        ? `${meeting.cancelledBy ?? meeting.organizer} 于 ${meeting.cancelledAt ?? '未知时间'} 取消了会议。`
        : meeting?.status === 'expired'
          ? '会议已超过计划时间且未开始，当前入会信息已失效。'
          : '';

  const meetNo = meeting?.onlineMeetingType === 'ruyi' ? meeting.meetingNo : undefined;
  const inviteText = buildMeetingInviteText({
    title,
    timeText,
    organizer,
    meetingNo: meetNo,
    password: meeting?.password,
    location: meeting?.roomId
      ? `${meeting.roomId} 会议室`
      : event?.room
        ? `${event.room} 会议室`
        : meeting?.location ?? event?.location,
    onlineType: meeting?.onlineMeetingType,
    externalUrl: meeting?.externalMeetingUrl,
  });

  const myResponse = meeting?.participantStatus?.[MAIN_USER_NAME]?.response ?? 'pending';
  const canRespond = Boolean(
    meeting
    && meeting.organizer !== MAIN_USER_NAME
    && meeting.participants.includes(MAIN_USER_NAME)
    && meeting.status === 'scheduled',
  );

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(inviteText);
    if (!ok) {
      setToast('复制失败，请手动选择会议信息');
      return;
    }
    setCopied(true);
    setToast('会议信息已复制');
    window.setTimeout(() => setCopied(false), 1600);
  };

  const handleLaunch = () => {
    if (!isIjxClientInstalled()) {
      setDownloadPrompt(true);
      return;
    }
    setConfirmLaunch(true);
  };

  const confirmClientLaunch = () => {
    if (!meeting) return;
    requestClientMeetingStart({
      meetingId: meeting.id,
      meetingNo: meeting.meetingNo,
      password: meeting.password,
      title: meeting.title,
    });
    setConfirmLaunch(false);
    setToast('已向 iJX 客户端发送发起会议请求，请在客户端中完成');
  };

  const onlineCard = showOnlineCard && meeting ? (
    <section
      data-requirement-id="portal-online-meeting-launch"
      className="rounded-xl border border-gray-100 bg-gray-50/70 p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-theme-50 text-theme-600">
            <Video size={18} />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-semibold text-gray-800">
              {isRuyi ? '如意会议' : '其他视频会议'}
              {statusMeta && <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${statusMeta.className}`}>{statusMeta.label}</span>}
            </div>
            {isRuyi ? (
              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
                <span>会议号 <strong className="font-medium text-gray-700">{meeting.meetingNo || '未生成'}</strong></span>
                <span>入会密码 <strong className="font-medium text-gray-700">{meeting.password || '未设置'}</strong></span>
              </div>
            ) : (
              <a
                href={meeting.externalMeetingUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-1.5 block truncate text-xs text-theme-600 hover:text-theme-700"
              >
                {meeting.externalMeetingUrl || '未设置会议链接'}
              </a>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {showLaunch && (
            <button
              type="button"
              onClick={handleLaunch}
              className="h-9 whitespace-nowrap rounded-lg bg-theme-500 px-4 text-sm font-medium text-white transition-colors hover:bg-theme-600"
            >
              发起线上会议
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            title={copied ? '已复制会议信息' : '复制会议信息'}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-500 transition-colors hover:border-theme-300 hover:text-theme-700"
          >
            {copied ? <Check size={16} className="text-emerald-500" /> : <Copy size={16} />}
          </button>
        </div>
      </div>
      {isRuyi && (
        <p className="mt-3 text-xs leading-5 text-gray-400">
          {showLaunch
            ? '发起会议后将在 iJX 客户端中打开对应会议的发起页面；需要先安装客户端。'
            : isOrganizer
              ? '会议已开始或已结束，请在 iJX 客户端中查看会议状态。'
              : '线上会议由召集人发起；入会后可使用会议号与密码。'}
        </p>
      )}
    </section>
  ) : undefined;

  const statusNoticeSection = statusNotice ? (
    <div className="mt-5 rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm leading-5 text-amber-700">{statusNotice}</div>
  ) : undefined;

  const footer = canRespond && meeting ? (
    <div className="flex items-center justify-end gap-3">
      {([
        ['accepted', '接受'],
        ['declined', '拒绝'],
        ['tentative', '待定'],
      ] as const).map(([value, label]) => {
        const selected = myResponse === value;
        const selectedClass = value === 'accepted'
          ? 'border-theme-500 bg-theme-500 text-white'
          : value === 'declined'
            ? 'border-red-200 bg-red-50 text-red-600'
            : 'border-amber-200 bg-amber-50 text-amber-700';
        return (
          <button
            key={value}
            type="button"
            onClick={() => {
              respondMeeting(meeting.id, MAIN_USER_NAME, value);
              setToast(`已回复：${label}`);
            }}
            className={`h-10 min-w-[76px] rounded-lg border px-4 text-sm font-medium transition-colors ${selected ? selectedClass : 'border-gray-200 bg-white text-gray-600 hover:border-theme-300 hover:text-theme-700'}`}
          >
            {label}
          </button>
        );
      })}
    </div>
  ) : undefined;

  return (
    <>
      <ScheduleDetailDialog
        requirementId="portal-schedule-detail"
        title={title}
        status={meeting && meeting.status !== 'scheduled' ? statusMeta ?? undefined : undefined}
        timeText={timeText}
        persons={[
          ...(organizer ? [{ label: '召集人', name: organizer }] : []),
          ...(creator ? [{ label: '创建人', name: creator }] : []),
        ]}
        participants={participants}
        participantLimit={9}
        fields={fields}
        description={event?.description ?? meeting?.description}
        leadingSection={onlineCard}
        extraSections={statusNoticeSection}
        footer={footer}
        widthClassName="max-w-[680px]"
        escapeDisabled={confirmLaunch || downloadPrompt}
        closeOnBackdrop={!confirmLaunch && !downloadPrompt}
        onClose={onClose}
        actions={(
          <HeaderIconButton title="关闭" tone="body" onClick={onClose}>
            <X size={18} strokeWidth={1.75} />
          </HeaderIconButton>
        )}
      />

      {toast && (
        <div className="fixed left-1/2 top-16 z-[130] -translate-x-1/2 rounded-lg bg-gray-900 px-5 py-3 text-sm text-white shadow-xl">
          {toast}
        </div>
      )}

      <Modal
        open={confirmLaunch}
        title="是否拉起 iJX 客户端？"
        onClose={() => setConfirmLaunch(false)}
        widthClassName="max-w-[480px]"
        zIndexClassName="z-[120]"
        footer={(
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setConfirmLaunch(false);
                setIjxClientInstalled(false);
                setDownloadPrompt(true);
              }}
              className="text-xs text-gray-400 transition-colors hover:text-gray-600"
            >
              未安装客户端？前往下载
            </button>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setConfirmLaunch(false)}
                className="h-10 min-w-[80px] rounded-lg border border-gray-200 bg-white px-4 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                取消
              </button>
              <button
                type="button"
                onClick={confirmClientLaunch}
                className="h-10 min-w-[80px] rounded-lg bg-theme-500 px-4 text-sm font-medium text-white hover:bg-theme-600"
              >
                拉起客户端
              </button>
            </div>
          </div>
        )}
      >
        <div className="px-6 py-5 text-sm leading-6 text-gray-600">
          发起线上会议需要在 iJX 客户端中完成。确认后将拉起客户端，并打开「{title}」的会议发起页面。
        </div>
      </Modal>

      <Modal
        open={downloadPrompt}
        title="未检测到 iJX 客户端"
        onClose={() => setDownloadPrompt(false)}
        widthClassName="max-w-[480px]"
        zIndexClassName="z-[120]"
        footer={(
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setIjxClientInstalled(true);
                setDownloadPrompt(false);
                setToast('已重新检测：客户端已安装');
              }}
              className="text-xs text-gray-400 transition-colors hover:text-gray-600"
            >
              已安装？重新检测
            </button>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setDownloadPrompt(false)}
                className="h-10 min-w-[80px] rounded-lg border border-gray-200 bg-white px-4 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  setDownloadPrompt(false);
                  onClose();
                  navigate('/download');
                }}
                className="flex h-10 min-w-[80px] items-center justify-center gap-1.5 rounded-lg bg-theme-500 px-4 text-sm font-medium text-white hover:bg-theme-600"
              >
                <Download size={15} /> 前往下载
              </button>
            </div>
          </div>
        )}
      >
        <div className="px-6 py-5 text-sm leading-6 text-gray-600">
          发起线上会议需要在 iJX 客户端中完成。请下载并安装 iJX 客户端后，重新发起会议。
        </div>
      </Modal>
    </>
  );
}
