import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Copy, Download, Video } from 'lucide-react';
import { MAIN_USER_NAME } from '../../data/people';
import {
  useMeetingStore,
  type CalendarEventRecord,
  type MeetingRecord,
  type MeetingStatus,
} from '../../store/meetingStore';
import { isIjxClientInstalled, requestClientMeetingStart, setIjxClientInstalled } from '../../utils/clientLaunch';
import { copyTextToClipboard } from '../../utils/clipboard';
import { buildMeetingInviteText } from '../../utils/meetingInvite';
import Modal from '../interaction/Modal';

/**
 * 日程 / 会议详情共享的业务区块（PC 客户端与 Web 门户双端复用）：
 * 状态标签、状态提示条、线上会议卡（复制邀请 / 发起线上会议 / 拉起客户端）、参与回复 footer。
 */

export const meetingStatusMeta: Record<MeetingStatus, { label: string; className: string }> = {
  scheduled: { label: '待开始', className: 'bg-blue-50 text-blue-700' },
  pending_approval: { label: '审批中', className: 'bg-amber-50 text-amber-700' },
  rejected: { label: '已驳回', className: 'bg-red-50 text-red-700' },
  ongoing: { label: '进行中', className: 'bg-emerald-50 text-emerald-700' },
  ended: { label: '已结束', className: 'bg-gray-100 text-gray-600' },
  cancelled: { label: '已取消', className: 'bg-red-50 text-red-600' },
  expired: { label: '已失效', className: 'bg-gray-100 text-gray-500' },
};

/** 会议非「待开始」时的头部状态标签；普通日程 / 待开始会议返回 undefined */
export function meetingStatusOf(meeting?: MeetingRecord): { label: string; className: string } | undefined {
  if (!meeting || meeting.status === 'scheduled') return undefined;
  return meetingStatusMeta[meeting.status];
}

/** 会议异常状态提示条（审批中 / 已驳回 / 已取消 / 已失效），正常状态返回 null */
export function ScheduleStatusNotice({ meeting }: { meeting?: MeetingRecord }) {
  if (!meeting) return null;
  const notice = meeting.status === 'pending_approval'
    ? meeting.approvalNote ?? '会议正在审批，审批通过后将自动确认会议室。'
    : meeting.status === 'rejected'
      ? meeting.approvalNote ?? '会议审批未通过，请调整会议信息后重新提交。'
      : meeting.status === 'cancelled'
        ? `${meeting.cancelledBy ?? meeting.organizer} 于 ${meeting.cancelledAt ?? '未知时间'} 取消了会议。`
        : meeting.status === 'expired'
          ? '会议已超过计划时间且未开始，当前入会信息已失效。'
          : '';
  if (!notice) return null;
  return (
    <div className="mt-5 rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm leading-5 text-amber-700">
      {notice}
    </div>
  );
}

interface OnlineMeetingCardProps {
  meeting: MeetingRecord;
  title: string;
  timeText: string;
  organizer?: string;
  /** 来源日程记录：复制会议邀请时补充会议室 / 线下地点信息 */
  event?: CalendarEventRecord;
  /** 二级弹框（拉起确认 / 下载引导）打开时通知父级锁定 Esc 与遮罩关闭 */
  onLockChange?: (locked: boolean) => void;
  /** 轻提示回调，由父级统一渲染 toast */
  onToast?: (text: string) => void;
}

/** 线上会议卡：如意会议展示会议号/密码与「发起线上会议」，外部会议展示链接；均支持复制会议邀请 */
export function ScheduleOnlineMeetingCard({ meeting, title, timeText, organizer, event, onLockChange, onToast }: OnlineMeetingCardProps) {
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);
  const [confirmLaunch, setConfirmLaunch] = useState(false);
  const [downloadPrompt, setDownloadPrompt] = useState(false);

  useEffect(() => {
    onLockChange?.(confirmLaunch || downloadPrompt);
  }, [confirmLaunch, downloadPrompt, onLockChange]);

  const isRuyi = meeting.onlineMeetingType === 'ruyi';
  const isExternal = meeting.onlineMeetingType === 'external';
  const isOrganizer = meeting.organizer === MAIN_USER_NAME;
  const showLaunch = isRuyi && meeting.status === 'scheduled' && isOrganizer;
  if (!isRuyi && !isExternal) return null;
  const statusMeta = meetingStatusMeta[meeting.status];

  const inviteText = buildMeetingInviteText({
    title,
    timeText,
    organizer,
    meetingNo: isRuyi ? meeting.meetingNo : undefined,
    password: meeting.password,
    location: meeting.roomId
      ? `${meeting.roomId} 会议室`
      : event?.room
        ? `${event.room} 会议室`
        : meeting.location ?? event?.location,
    onlineType: meeting.onlineMeetingType,
    externalUrl: meeting.externalMeetingUrl,
  });

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(inviteText);
    if (!ok) {
      onToast?.('复制失败，请手动选择会议信息');
      return;
    }
    setCopied(true);
    onToast?.('会议信息已复制');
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
    requestClientMeetingStart({
      meetingId: meeting.id,
      meetingNo: meeting.meetingNo,
      password: meeting.password,
      title: meeting.title,
    });
    setConfirmLaunch(false);
    onToast?.('已向 iJX 客户端发送发起会议请求，请在客户端中完成');
  };

  return (
    <>
      <section className="rounded-xl border border-gray-100 bg-gray-50/70 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-theme-50 text-theme-600">
              <Video size={18} />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm font-semibold text-gray-800">
                {isRuyi ? '如意会议' : '其他视频会议'}
                <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${statusMeta.className}`}>{statusMeta.label}</span>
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
               data-requirement-id="custom-20261215-001">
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
                onToast?.('已重新检测：客户端已安装');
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

interface RespondFooterProps {
  meeting?: MeetingRecord;
  /** 回复成功后的轻提示文案，由父级统一渲染 toast */
  onToast?: (text: string) => void;
}

/** 参与回复 footer：本人为被邀请人且会议待开始时展示接受/拒绝/待定 */
export function ScheduleRespondFooter({ meeting, onToast }: RespondFooterProps) {
  const respondMeeting = useMeetingStore((state) => state.respondMeeting);
  if (!meeting) return null;
  const myResponse = meeting.participantStatus?.[MAIN_USER_NAME]?.response ?? 'pending';
  const canRespond = Boolean(
    meeting.organizer !== MAIN_USER_NAME
    && meeting.participants.includes(MAIN_USER_NAME)
    && meeting.status === 'scheduled',
  );
  if (!canRespond) return null;

  return (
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
              onToast?.(`已回复：${label}`);
            }}
            className={`h-10 min-w-[76px] rounded-lg border px-4 text-sm font-medium transition-colors ${selected ? selectedClass : 'border-gray-200 bg-white text-gray-600 hover:border-theme-300 hover:text-theme-700'}`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
