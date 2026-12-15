import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import { Check, Copy, FileVideo, MoreHorizontal, Pencil, Play, X } from 'lucide-react';
import { MAIN_USER_NAME } from '../data/people';
import { formatDuration, type MeetingRecord, useMeetingStore } from '../store/meetingStore';
import { openScheduleTaskWindow } from '../utils/taskWindow';
import { copyTextToClipboard } from '../utils/clipboard';
import { buildMeetingInviteText } from '../utils/meetingInvite';
import Modal from './interaction/Modal';
import ScheduleDetailDialog, {
  CheckInHeaderButton,
  HeaderIconButton,
  formatScheduleTimeText,
  type ScheduleDetailField,
  type ScheduleDetailParticipant,
} from './detail/ScheduleDetailDialog';

const responseLabels: Record<string, { label: string; textClass: string }> = {
  accepted: { label: '已接受', textClass: 'text-emerald-600' },
  declined: { label: '已拒绝', textClass: 'text-red-500' },
  tentative: { label: '待定', textClass: 'text-amber-600' },
  pending: { label: '未回复', textClass: 'text-[var(--ui-text-weak)]' },
};
const statusMeta = {
  scheduled: { label: '待开始', className: 'bg-blue-50 text-blue-700' },
  pending_approval: { label: '审批中', className: 'bg-amber-50 text-amber-700' },
  rejected: { label: '已驳回', className: 'bg-red-50 text-red-700' },
  ongoing: { label: '进行中', className: 'bg-emerald-50 text-emerald-700' },
  ended: { label: '已结束', className: 'bg-gray-100 text-gray-600' },
  cancelled: { label: '已取消', className: 'bg-red-50 text-red-600' },
  expired: { label: '已失效', className: 'bg-gray-100 text-gray-500' },
} as const;

interface Props {
  meeting: MeetingRecord;
  onClose: () => void;
  /** 进入会议时由父组件接管：关闭弹框并打开 RTC 桥接浮层 */
  onEnterRtc?: (meeting: MeetingRecord) => void;
}

/** 会议详情：复用通用日程详情骨架，仅追加会议专属区块（状态说明 / 参会统计 / 录制文件）与底部动作 */
export default function MeetingDetailDialog({ meeting: initial, onClose, onEnterRtc }: Props) {
  const navigate = useNavigate();
  const meeting = useMeetingStore((state) => state.meetings.find((item) => item.id === initial.id)) ?? initial;
  const recordings = useMeetingStore(useShallow((state) => state.recordings.filter((item) => item.meetingId === meeting.id)));
  const respondMeeting = useMeetingStore((state) => state.respondMeeting);
  const cancelMeetingAction = useMeetingStore((state) => state.cancelMeeting);
  const updateMeeting = useMeetingStore((state) => state.updateMeeting);
  const checkInOnline = useMeetingStore((state) => state.checkInOnline);
  const endMeetingWithOutputs = useMeetingStore((state) => state.endMeetingWithOutputs);
  const [copied, setCopied] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => { if (!toast) return; const t = window.setTimeout(() => setToast(''), 2200); return () => window.clearTimeout(t); }, [toast]);

  const meta = statusMeta[meeting.status];
  const isCancelled = meeting.status === 'cancelled';
  const isMine = meeting.organizer === MAIN_USER_NAME;
  const isInvitee = !isMine && meeting.participants.includes(MAIN_USER_NAME);
  const canRespond = isInvitee && meeting.status === 'scheduled' && !isCancelled;
  const canCancel = isMine && ['scheduled', 'pending_approval'].includes(meeting.status) && new Date() < new Date(meeting.scheduledStart.replace(' ', 'T'));
  /** 编辑与日程详情对齐：未开始（待开始 / 审批中）的本人会议均可编辑，不受计划时间是否已过影响 */
  const canEdit = isMine && ['scheduled', 'pending_approval'].includes(meeting.status);
  const canJoin = ['scheduled', 'ongoing'].includes(meeting.status);
  const canStart = isMine && meeting.status === 'scheduled';
  const isOnline = meeting.onlineMeetingType != null && meeting.onlineMeetingType !== 'none';
  const onlineText = meeting.onlineMeetingType === 'ruyi' ? '如意会议' : meeting.onlineMeetingType === 'external' ? (meeting.externalMeetingUrl ?? '--') : '不使用线上会议';
  const participants: ScheduleDetailParticipant[] = meeting.participants.map((name) => {
    const response = meeting.participantStatus?.[name]?.response;
    return { name, response: response ?? 'pending' };
  });
  // 字段集与日程详情弹框对齐：会议室 / 会议类型（处室级·部门级·公司级）/ 会议提醒 / 周期；
  // 会议只多「线上会议」，线上会议再加「会议号 / 入会密码」；值为空整行隐藏
  const fields: ScheduleDetailField[] = [
    { label: '会议室', value: meeting.roomId ?? meeting.location },
    { label: '会议类型', value: meeting.meetingLevel },
    { label: '会议提醒', value: meeting.reminder },
    { label: '周期', value: meeting.repeatRule },
    ...(isOnline ? [
      { label: '线上会议', value: onlineText },
      { label: '会议号', value: meeting.meetingNo || '--' },
      { label: '入会密码', value: meeting.password || '未设置' },
    ] : []),
  ];
  const myResponse = meeting.participantStatus?.[MAIN_USER_NAME]?.response ?? 'pending';
  const statusNotice = meeting.status === 'pending_approval'
    ? meeting.approvalNote ?? '会议正在审批，审批通过后将自动确认会议室。'
    : meeting.status === 'rejected'
      ? meeting.approvalNote ?? '会议审批未通过，请调整会议信息后重新提交。'
      : meeting.status === 'cancelled'
        ? `${meeting.cancelledBy ?? meeting.organizer} 于 ${meeting.cancelledAt ?? '未知时间'} 取消了会议。`
        : meeting.status === 'expired'
          ? '会议已超过计划时间且未开始，当前入会信息已失效。'
          : '';
  const hasFooter = canRespond || (canJoin && meeting.onlineMeetingType === 'ruyi') || (canJoin && meeting.onlineMeetingType === 'external' && Boolean(meeting.externalMeetingUrl));

  /** 签到：原型演示，仅提示已导出，不做真实下载 */
  const handleExportCheckIn = () => setToast('签到明细.xlsx 已导出');

  const copyInvite = async () => {
    const timeText = formatScheduleTimeText(meeting.scheduledStart.slice(0, 10), meeting.scheduledStart.slice(11, 16), meeting.scheduledEnd.slice(11, 16));
    const text = buildMeetingInviteText({
      title: meeting.title,
      timeText,
      organizer: meeting.organizer,
      meetingNo: meeting.meetingNo,
      password: meeting.password,
      location: meeting.roomId ? `${meeting.roomId} 会议室` : meeting.location,
      onlineType: meeting.onlineMeetingType,
      externalUrl: meeting.externalMeetingUrl,
    });
    const ok = await copyTextToClipboard(text);
    if (!ok) {
      setToast('复制失败，请手动选择会议信息');
      return;
    }
    setCopied(true); window.setTimeout(() => setCopied(false), 1200);
  };

  const extraSections = (
    <>
      {statusNotice && (
        <div className={`mt-5 rounded-lg border px-4 py-3 text-sm leading-5 ${
          meeting.status === 'rejected' || meeting.status === 'cancelled'
            ? 'border-red-100 bg-red-50 text-red-700'
            : meeting.status === 'pending_approval'
              ? 'border-amber-100 bg-amber-50 text-amber-700'
              : 'border-[var(--ui-border)] bg-[var(--ui-surface-selected)] text-[var(--ui-text-body)]'
        }`}>{statusNotice}</div>
      )}

      <section className="mt-5 border-t border-[var(--ui-border)] pt-5">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-[var(--ui-text-title)]">录制文件</h3>
          {recordings.length > 0 && <span className="text-xs text-[var(--ui-text-weak)]">共 {recordings.length} 个</span>}
        </div>
        {recordings.length === 0 ? (
          <div className="mt-3 flex items-center justify-center gap-2 rounded-lg bg-[var(--ui-surface-selected)] py-7 text-sm text-[var(--ui-text-weak)]"><FileVideo size={18} />本次会议暂无录制文件</div>
        ) : (
          <div className="mt-3 divide-y divide-[var(--ui-border)]">
            {recordings.map((recording) => (
              <button key={recording.id} type="button" onClick={() => navigate(`/pc_client/meetings/recordings/${recording.id}`, { state: { returnView: 'meetings', returnMeetingId: meeting.id } })} className="group flex w-full items-center gap-4 py-3 text-left">
                <span className="relative flex h-[54px] w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[var(--ui-surface-selected)] text-[var(--ui-text-weak)]">
                  {recording.coverUrl ? <img src={recording.coverUrl} alt="" className="h-full w-full object-cover" /> : <FileVideo size={20} />}
                  <span className="absolute inset-0 flex items-center justify-center bg-black/15 text-white opacity-0 transition group-hover:opacity-100"><Play size={18} fill="currentColor" /></span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-[var(--ui-text-title)]">{recording.name}</span>
                  <span className="mt-1 block truncate text-xs text-[var(--ui-text-weak)]">{recording.createdAt} · {formatDuration(recording.duration)} · {recording.fileSize}</span>
                </span>
                <span className="shrink-0 text-xs text-[var(--ui-text-body)]">{recording.status === 'completed' ? '已完成' : recording.status === 'processing' ? '生成中' : recording.status === 'failed' ? '生成失败' : recording.status === 'unavailable' ? '原文件失效' : '等待处理'}</span>
                <span className="shrink-0 text-sm text-theme-600">查看</span>
              </button>
            ))}
          </div>
        )}
      </section>
    </>
  );

  return (
    <>
      <ScheduleDetailDialog
        requirementId="ruyi-meetings-detail"
        title={meeting.title}
        status={meta}
        timeText={formatScheduleTimeText(meeting.scheduledStart.slice(0, 10), meeting.scheduledStart.slice(11, 16), meeting.scheduledEnd.slice(11, 16))}
        subText={[meeting.roomId ? `${meeting.roomId} 会议室` : undefined, isCancelled && meeting.cancelledAt ? `${meeting.cancelledAt} 取消` : undefined].filter(Boolean).join(' · ')}
        widthClassName="max-w-[680px]"
        escapeDisabled={confirmCancel}
        onClose={onClose}
        persons={[{ label: '召集人', name: meeting.organizer }, { label: '创建人', name: meeting.creator ?? meeting.organizer }]}
        participants={participants}
        participantLimit={9}
        fields={fields}
        description={meeting.description}
        extraSections={extraSections}
        footer={hasFooter ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              {canRespond && (
                <>
                  <span className="text-sm text-[var(--ui-text-body)]">你收到会议邀请（当前：{responseLabels[myResponse].label}）</span>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => respondMeeting(meeting.id, MAIN_USER_NAME, 'accepted')} className={`h-8 rounded px-3 text-xs font-medium ${myResponse === 'accepted' ? 'bg-theme-600 text-white' : 'border border-[var(--ui-border)] text-[var(--ui-text-body)] hover:border-theme-500 hover:text-theme-700'}`}>接受</button>
                    <button type="button" onClick={() => respondMeeting(meeting.id, MAIN_USER_NAME, 'declined')} className={`h-8 rounded px-3 text-xs font-medium ${myResponse === 'declined' ? 'border border-theme-500 bg-theme-50 text-theme-700' : 'border border-[var(--ui-border)] text-[var(--ui-text-body)] hover:text-theme-700'}`}>拒绝</button>
                    <button type="button" onClick={() => respondMeeting(meeting.id, MAIN_USER_NAME, 'tentative')} className={`h-8 rounded px-3 text-xs font-medium ${myResponse === 'tentative' ? 'border border-theme-500 bg-theme-50 text-theme-700' : 'border border-[var(--ui-border)] text-[var(--ui-text-body)] hover:text-theme-700'}`}>待定</button>
                  </div>
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              {isMine && meeting.status === 'ongoing' && <button type="button" onClick={() => endMeetingWithOutputs(meeting.id)} className="h-9 rounded border border-red-200 px-4 text-sm text-red-600 hover:bg-red-50">结束会议</button>}
              {canJoin && meeting.onlineMeetingType === 'ruyi' && (
                <button
                  type="button"
                  data-requirement-id="ruyi-meetings-rtc-bridge"
                  onClick={() => { if (meeting.roomOpened) setToast('已在会议中'); else { updateMeeting(meeting.id, { onlineStarted: true, roomOpened: true }); checkInOnline(meeting.id, MAIN_USER_NAME); onEnterRtc?.(meeting); } }}
                  className="h-9 rounded bg-theme-600 px-4 text-sm font-medium text-white hover:bg-theme-700"
                >{meeting.status === 'ongoing' ? '进入会议' : canStart ? '发起会议' : '加入会议'}</button>
              )}
              {canJoin && meeting.onlineMeetingType === 'external' && meeting.externalMeetingUrl && <button type="button" onClick={() => window.open(meeting.externalMeetingUrl, '_blank', 'noopener,noreferrer')} className="h-9 rounded bg-theme-600 px-4 text-sm font-medium text-white hover:bg-theme-700">打开会议链接</button>}
            </div>
          </div>
        ) : undefined}
        actions={(
          <>
            <CheckInHeaderButton onClick={handleExportCheckIn} />
            <HeaderIconButton title={copied ? '已复制邀请' : '复制邀请'} onClick={copyInvite}>
              <span className="relative flex h-4 w-4 items-center justify-center">
                {copied ? <Check size={16} className="text-emerald-500" /> : <Copy size={16} />}
              </span>
            </HeaderIconButton>
            {canEdit && <HeaderIconButton title="编辑" onClick={() => openScheduleTaskWindow({ mode: 'meeting', action: 'edit', id: meeting.id })}><Pencil size={16} /></HeaderIconButton>}
            {isMine && !isCancelled && (
              <div className="relative">
                <HeaderIconButton title="更多" active={menuOpen} onClick={() => setMenuOpen((open) => !open)}><MoreHorizontal size={18} /></HeaderIconButton>
                {menuOpen && (
                  <div className="absolute right-0 top-10 z-30 w-44 overflow-hidden rounded-md border border-[var(--ui-border)] bg-white py-1 shadow-lg dark:bg-gray-800">
                    <button
                      type="button"
                      disabled={!canCancel}
                      title={canCancel ? '' : '仅本人发起且未开始的会议可取消'}
                      onClick={() => { setMenuOpen(false); setConfirmCancel(true); }}
                      className="block w-full px-4 py-2 text-left text-sm text-[var(--ui-text-title)] hover:bg-[var(--ui-surface-selected)] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
                    >取消会议</button>
                  </div>
                )}
              </div>
            )}
            <HeaderIconButton title="关闭" tone="body" onClick={onClose}><X size={18} strokeWidth={1.75} /></HeaderIconButton>
          </>
        )}
      />

      {toast && <div className="fixed right-8 top-20 z-[130] flex items-center gap-2 rounded-lg bg-black/75 px-4 py-2.5 text-sm text-white shadow-lg"><Check size={15} className="text-emerald-300" />{toast}</div>}

      {confirmCancel && (
        <Modal
          open
          title="取消会议"
          onClose={() => setConfirmCancel(false)}
          widthClassName="max-w-[480px]"
          zIndexClassName="z-[120]"
          footer={(
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setConfirmCancel(false)} className="flex h-10 min-w-[80px] items-center justify-center rounded-lg border border-[var(--ui-border)] px-4 text-base text-[var(--ui-text-title)] transition-colors hover:bg-[var(--ui-surface-selected)]">暂不取消</button>
              <button type="button" onClick={() => { cancelMeetingAction(meeting.id, MAIN_USER_NAME); setConfirmCancel(false); setToast('会议已取消'); }} className="flex h-10 min-w-[80px] items-center justify-center rounded-lg bg-red-600 px-4 text-base text-white hover:bg-red-700">确认取消</button>
            </div>
          )}
        >
          <div className="px-6 py-5 text-base leading-6 text-[var(--ui-text-body)]">确认取消「{meeting.title}」？取消后将通知全部参会人，并释放会议室占用与日历日程。</div>
        </Modal>
      )}
    </>
  );
}
