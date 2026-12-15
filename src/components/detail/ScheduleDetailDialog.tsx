import { useState, type ReactNode } from 'react';
import { Check, X } from 'lucide-react';
import Modal from '../interaction/Modal';
import { getPersonAvatar } from '../../data/people';

/**
 * 通用日程详情弹框
 * 日程 / 会议 / 休假统一复用本骨架：头部（标题 + 时间 + 图标操作）、
 * 参与人、字段行、描述，以及各业务自定义区块。
 */

export type ScheduleDetailResponse = 'accepted' | 'declined' | 'tentative' | 'pending';

export interface ScheduleDetailParticipant {
  name: string;
  response: ScheduleDetailResponse;
}

export interface ScheduleDetailPerson {
  label: string;
  name: string;
}

export interface ScheduleDetailField {
  label: string;
  value?: string;
}

interface Props {
  title: string;
  /** 标题右侧状态标签（会议状态等），日程详情可不传 */
  status?: { label: string; className?: string };
  /** 头部时间行（如「10月29日(周三) 09:00-10:00」） */
  timeText: string;
  /** 时间行下方补充说明（会议形式、会议室等） */
  subText?: string;
  /** 右上操作区，使用 HeaderIconButton 或自定义按钮 */
  actions?: ReactNode;
  /** 召集人 / 创建人 */
  persons?: ScheduleDetailPerson[];
  participants?: ScheduleDetailParticipant[];
  /** 参与者折叠阈值，超出时提供展开/收起；不传则全部展示 */
  participantLimit?: number;
  fields?: ScheduleDetailField[];
  description?: string;
  /** 描述之后的业务区块（会议状态说明、参会统计、录制文件等） */
  extraSections?: ReactNode;
  /** 正文顶部的重点区块（如线上会议号/入会操作），先于人员与字段展示 */
  leadingSection?: ReactNode;
  footer?: ReactNode;
  widthClassName?: string;
  onClose: () => void;
  closeOnBackdrop?: boolean;
  escapeDisabled?: boolean;
  requirementId?: string;
}

const WEEKDAY_LABELS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

/** yyyy-MM-dd + HH:mm-HH:mm → 「M月D日(周E) HH:mm-HH:mm」；无时间返回全天 */
export function formatScheduleTimeText(date: string, startTime?: string, endTime?: string, spaced = false): string {
  const [year, month, day] = date.split('-').map(Number);
  const weekday = WEEKDAY_LABELS[new Date(year, month - 1, day)?.getDay() ?? 0];
  const monthDay = `${month}月${day}日`;
  const gap = spaced ? ' - ' : '-';
  if (!startTime || !endTime) return spaced ? `${monthDay} (${weekday}) 全天` : `${monthDay}(${weekday}) 全天`;
  return spaced ? `${monthDay} (${weekday}) ${startTime} - ${endTime}` : `${monthDay}(${weekday}) ${startTime}${gap}${endTime}`;
}

/** 头部图标按钮：热区 36px，hover 底色 + 图标转标题色 */
export function HeaderIconButton({ title, onClick, children, tone = 'weak', active = false }: {
  title: string;
  onClick: () => void;
  children: ReactNode;
  tone?: 'weak' | 'body';
  active?: boolean;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
        active ? 'text-[var(--ui-brand-accent)]' : tone === 'weak' ? 'text-[var(--ui-text-weak)]' : 'text-[var(--ui-text-body)]'
      } hover:bg-[var(--ui-surface-selected)] hover:text-[var(--ui-text-title)]`}
    >
      {children}
    </button>
  );
}

/** 头部「签」按钮：日程/会议详情通用的签到入口，点击导出签到明细 Excel */
export function CheckInHeaderButton({ title = '签到', onClick }: { title?: string; onClick: () => void }) {
  return (
    <HeaderIconButton title={title} onClick={onClick}>
      <span className="flex h-5 w-5 items-center justify-center rounded-full border-[1.5px] text-2xs leading-none">签</span>
    </HeaderIconButton>
  );
}

/** 字段行：标签 14/600、值 14/400；值为空整行隐藏 */
function FieldRow({ label, value }: ScheduleDetailField) {
  if (!value) return null;
  return (
    <div className="flex h-9 items-center">
      <dt className="w-[120px] shrink-0 text-base font-semibold text-[var(--ui-text-title)]">{label}</dt>
      <dd className="min-w-0 flex-1 truncate text-base text-[var(--ui-text-body)]" title={value}>{value}</dd>
    </div>
  );
}

/** 人员行（召集人/创建人）：36px 头像 + 姓名 */
function PersonRow({ label, name }: ScheduleDetailPerson) {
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
function ParticipantCell({ participant }: { participant: ScheduleDetailParticipant }) {
  const badgeClass = participant.response === 'accepted'
    ? 'bg-emerald-500'
    : participant.response === 'declined'
      ? 'bg-red-500'
      : participant.response === 'tentative'
        ? 'bg-amber-500'
        : 'bg-[var(--ui-brand-accent)]';
  return (
    <div className="flex items-center">
      <div className="relative shrink-0">
        <img src={getPersonAvatar(participant.name)} alt={participant.name} className="h-9 w-9 rounded-full object-cover" />
        <span className={`absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full text-white ring-2 ring-white ${badgeClass}`}>
          {participant.response === 'accepted' && <Check size={9} strokeWidth={3} />}
          {participant.response === 'declined' && <X size={10} strokeWidth={2.5} />}
          {participant.response === 'pending' && <span className="text-[9px] font-bold leading-none">?</span>}
          {participant.response === 'tentative' && <span className="text-[9px] font-bold leading-none">~</span>}
        </span>
      </div>
      <span className="ml-2 truncate text-base text-[var(--ui-text-body)]">{participant.name}</span>
    </div>
  );
}

export default function ScheduleDetailDialog({
  title, status, timeText, subText, actions, persons = [], participants = [], participantLimit,
  fields = [], description, extraSections, leadingSection, footer, widthClassName = 'max-w-[640px]',
  onClose, closeOnBackdrop = true, escapeDisabled = false, requirementId,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const acceptedCount = participants.filter((item) => item.response === 'accepted').length;
  const declinedCount = participants.filter((item) => item.response === 'declined').length;
  const tentativeCount = participants.filter((item) => item.response === 'tentative').length;
  const pendingCount = participants.filter((item) => item.response === 'pending').length;
  const collapsible = participantLimit != null && participants.length > participantLimit;
  const visibleParticipants = collapsible && !expanded ? participants.slice(0, participantLimit) : participants;
  const statParts = [`${acceptedCount}人接受`, `${declinedCount}人拒绝`];
  if (tentativeCount > 0) statParts.push(`${tentativeCount}人待定`);
  statParts.push(`${pendingCount}人未回复`);

  const header = (
    <div className="shrink-0 border-b border-[var(--ui-border)] px-6 pb-4 pt-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="truncate text-xl font-semibold leading-6 text-[var(--ui-text-title)]" title={title}>{title}</h2>
            {status && <span className={`shrink-0 rounded px-2 py-0.5 text-xs font-medium ${status.className ?? 'bg-[var(--ui-surface-selected)] text-[var(--ui-text-body)]'}`}>{status.label}</span>}
          </div>
          <p className="mt-1.5 text-sm leading-5 text-[var(--ui-text-body)]">{timeText}{subText ? ` · ${subText}` : ''}</p>
        </div>
        {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
      </div>
    </div>
  );

  return (
    <div data-requirement-id={requirementId}>
      <Modal
        open
        title={title}
        onClose={onClose}
        widthClassName={widthClassName}
        closeOnBackdrop={closeOnBackdrop}
        escapeDisabled={escapeDisabled}
        header={header}
        footer={footer}
      >
        <div className="px-6 pb-8 pt-5">
          {leadingSection && <div className="mb-5">{leadingSection}</div>}
          <dl className="space-y-5">
            {persons.length > 0 && (
              <div className="space-y-2.5">
                {persons.map((person) => <PersonRow key={person.label} {...person} />)}
              </div>
            )}
            {participants.length > 0 && (
              <div>
                <div className="flex h-7 items-center">
                  <dt className="w-[120px] shrink-0 text-base font-semibold text-[var(--ui-text-title)]">参与者</dt>
                  <dd className="min-w-0 flex-1 truncate text-base text-[var(--ui-text-body)]">
                    {`共计${participants.length}位 （${statParts.join('， ')}）`}
                  </dd>
                </div>
                <div className="mt-3 flex">
                  <span aria-hidden className="w-[120px] shrink-0" />
                  <div className="grid min-w-0 flex-1 grid-cols-[repeat(3,minmax(0,132px))] gap-x-2 gap-y-3">
                    {visibleParticipants.map((participant) => (
                      <ParticipantCell key={participant.name} participant={participant} />
                    ))}
                  </div>
                </div>
                {collapsible && (
                  <button
                    type="button"
                    onClick={() => setExpanded((value) => !value)}
                    className="mt-2.5 pl-[120px] text-sm text-[var(--ui-text-weak)] transition-colors hover:text-[var(--ui-text-title)]"
                  >
                    {expanded ? '收起' : `展开全部 ${participants.length} 人`}
                  </button>
                )}
              </div>
            )}
            {fields.some((field) => field.value) && (
              <div className="space-y-1">
                {fields.map((field) => <FieldRow key={field.label} {...field} />)}
              </div>
            )}
            {description && (
              <div className="flex items-start pt-1">
                <dt className="w-[120px] shrink-0 text-base font-semibold leading-6 text-[var(--ui-text-title)]">描述</dt>
                <dd className="min-w-0 flex-1 whitespace-pre-wrap break-words text-base leading-6 text-[var(--ui-text-body)]">{description}</dd>
              </div>
            )}
          </dl>
          {extraSections}
        </div>
      </Modal>
    </div>
  );
}
