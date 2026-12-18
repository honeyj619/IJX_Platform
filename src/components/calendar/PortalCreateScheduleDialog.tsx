import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Clock, Info, MapPin, Paperclip, Video, X } from 'lucide-react';
import Modal from '../interaction/Modal';
import ParticipantSelector, { type ParticipantSelection } from '../ParticipantSelector';
import RoomPickerDialog from '../RoomPickerDialog';
import { MAIN_USER_AVATAR, MAIN_USER_NAME } from '../../data/people';
import { scheduleRoomPickerItems } from '../../data/scheduleRooms';
import { useImStore } from '../../store/imStore';
import { type OnlineMeetingType, type ScheduleMeetingDraft, useMeetingStore } from '../../store/meetingStore';

type RepeatUnit = '天' | '周' | '月' | '年';

interface CustomRepeatDraft {
  interval: string;
  unit: RepeatUnit;
  weekdays: string[];
  endDate: string;
}

interface PortalScheduleDraft {
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  allDay: boolean;
  repeatRule: string;
  reminder: string;
  participants: ParticipantSelection[];
  onlineMeetingType: OnlineMeetingType;
  password: string;
  externalMeetingUrl: string;
  roomId: string;
  location: string;
  meetingType: string;
  description: string;
  attachments: string[];
  /** 2210 会议室审批信息（客户端同款演示字段） */
  reason: string;
  unionChair: string;
  partySecretary: string;
}

interface PortalCreateScheduleDialogProps {
  open: boolean;
  onClose: () => void;
  /** 创建成功回调：由门户宿主关闭弹框并提示 */
  onCreated?: (title: string) => void;
}

const pad = (value: number) => String(value).padStart(2, '0');
const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};
const shiftDate = (value: string, offset: number) => {
  const date = new Date(`${value}T00:00:00`);
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};
const formatDateLabel = (value: string) => {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return `${pad(date.getMonth() + 1)}月${pad(date.getDate())}日 ${weekdays[date.getDay()]}`;
};
const timeToMinutes = (time: string) => {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
};

const repeatWeekdayOptions = ['日', '一', '二', '三', '四', '五', '六'];

const onlineTypeLabels: Record<OnlineMeetingType, string> = {
  none: '不使用线上会议',
  ruyi: '如意会议',
  external: '其他视频会议',
};

const reminderOptions = ['不提醒', '提前5分钟', '提前15分钟', '提前30分钟', '提前1小时', '提前1天'];
const meetingTypeOptions = ['处室级', '部门级', '公司级'];

const inputClass = 'h-10 w-full rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-800 outline-none transition placeholder:text-gray-400 focus:border-theme-500 focus:ring-2 focus:ring-theme-500/10 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-400';
/** 隐藏 Chrome 原生日期/时间选择器图标，保留字段左侧统一语义图标 */
const nativePickerHidden = '[&::-webkit-calendar-picker-indicator]:opacity-0';

const createDraft = (): PortalScheduleDraft => ({
  title: '',
  date: today(),
  startTime: '10:00',
  endTime: '11:00',
  allDay: false,
  repeatRule: '不重复',
  reminder: '提前15分钟',
  participants: [],
  onlineMeetingType: 'none',
  password: '',
  externalMeetingUrl: '',
  roomId: '',
  location: '',
  meetingType: '',
  description: '',
  attachments: [],
  reason: '工会活动',
  unionChair: '',
  partySecretary: '',
});

const createCustomRepeat = (date: string): CustomRepeatDraft => {
  const parsed = new Date(`${date}T00:00:00`);
  return {
    interval: '1',
    unit: '周',
    weekdays: [repeatWeekdayOptions[Number.isNaN(parsed.getTime()) ? 1 : parsed.getDay()]],
    endDate: shiftDate(date, 30),
  };
};

/** 参与者保存转换：联系人→姓名，群→展开成员姓名，邮箱保留原样；排除召集人与当前用户并去重 */
const expandParticipantNames = (selections: ParticipantSelection[], organizer: string): string[] => {
  const contacts = useImStore.getState().contacts;
  const names: string[] = [];
  selections.forEach((item) => {
    if (item.kind === 'person') {
      names.push(item.label);
    } else if (item.kind === 'group') {
      item.memberIds?.forEach((memberId) => {
        names.push(contacts.find((contact) => contact.id === memberId)?.name ?? memberId);
      });
    } else if (item.email) {
      names.push(item.email);
    }
  });
  return Array.from(new Set(names)).filter((name) => name !== organizer && name !== MAIN_USER_NAME);
};

/**
 * PC Web 门户「我的日程」创建日程弹框。
 * 采用门户页面内 Modal（非客户端独立任务窗口），字段与客户端创建日程一致，
 * 并在生产弹框式样上补充如意会议能力：会议方式、会议类型、会议室、入会密码与右侧忙闲时间轴。
 */
export default function PortalCreateScheduleDialog({ open, onClose, onCreated }: PortalCreateScheduleDialogProps) {
  const [draft, setDraft] = useState<PortalScheduleDraft>(createDraft);
  const [savedSnapshot, setSavedSnapshot] = useState(() => JSON.stringify(createDraft()));
  const [customRepeat, setCustomRepeat] = useState<CustomRepeatDraft>(() => createCustomRepeat(today()));
  const [customRepeatSnapshot, setCustomRepeatSnapshot] = useState(() => JSON.stringify(createCustomRepeat(today())));
  const [roomPickerOpen, setRoomPickerOpen] = useState(false);
  const [batchPickerOpen, setBatchPickerOpen] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [attachmentError, setAttachmentError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [meetingTypeError, setMeetingTypeError] = useState(false);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const approvalRef = useRef<HTMLDivElement>(null);

  const meetings = useMeetingStore((state) => state.meetings);
  const createSchedule = useMeetingStore((state) => state.createSchedule);

  const selectedRoom = scheduleRoomPickerItems.find((room) => room.id === draft.roomId);
  const isAllDay = draft.allDay;
  const invalidTime = !isAllDay && draft.endTime <= draft.startTime;
  const invalidExternalUrl = draft.onlineMeetingType === 'external' && !/^https?:\/\//i.test(draft.externalMeetingUrl.trim());
  const repeatMode = draft.repeatRule === '自定义' ? '自定义' : draft.repeatRule;
  // 选择了如意会议/其他视频会议或会议室时，会议类型必填（点提交才提示，平时不标红）
  const meetingTypeRequired = draft.onlineMeetingType !== 'none' || Boolean(draft.roomId);
  const meetingTypeMissing = meetingTypeRequired && !draft.meetingType;
  const submitDisabled = !draft.title.trim() || invalidTime || invalidExternalUrl || submitting;
  const isDirty = !submitting && (JSON.stringify(draft) !== savedSnapshot || JSON.stringify(customRepeat) !== customRepeatSnapshot);

  useEffect(() => {
    if (!open) return;
    const next = createDraft();
    const nextCustom = createCustomRepeat(next.date);
    setDraft(next);
    setSavedSnapshot(JSON.stringify(next));
    setCustomRepeat(nextCustom);
    setCustomRepeatSnapshot(JSON.stringify(nextCustom));
    setRoomPickerOpen(false);
    setBatchPickerOpen(false);
    setConfirmClose(false);
    setAttachmentError('');
    setSubmitting(false);
    const timer = window.setTimeout(() => titleInputRef.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, [open]);

  /** 选中需审批的 2210 会议室后，把审批字段滚入表单可视区 */
  useEffect(() => {
    if (draft.roomId === '2210') approvalRef.current?.scrollIntoView({ block: 'nearest' });
  }, [draft.roomId]);

  const selectedDate = new Date(`${draft.date}T00:00:00`);
  const selectedWeekday = Number.isNaN(selectedDate.getTime()) ? '一' : repeatWeekdayOptions[selectedDate.getDay()];
  const selectedMonthDay = Number.isNaN(selectedDate.getTime()) ? 1 : selectedDate.getDate();
  const selectedMonth = Number.isNaN(selectedDate.getTime()) ? 1 : selectedDate.getMonth() + 1;
  const repeatOptions = [
    '不重复',
    '每天',
    `每周${selectedWeekday}`,
    `每月${selectedMonthDay}日`,
    `每年${selectedMonth}月${selectedMonthDay}日`,
    '每个工作日（周一至周五）',
    '自定义',
  ];

  const customRepeatLabel = useMemo(() => {
    const interval = Math.max(1, Number(customRepeat.interval) || 1);
    let rule = `每 ${interval} ${customRepeat.unit}`;
    if (customRepeat.unit === '周') {
      const weekdays = customRepeat.weekdays.length > 0 ? customRepeat.weekdays : [selectedWeekday];
      rule += `，周${weekdays.join('、周')}`;
    }
    return `${rule}，截至 ${customRepeat.endDate || shiftDate(draft.date, 30)}`;
  }, [customRepeat, draft.date, selectedWeekday]);

  const participantsForContext = useMemo(
    () => Array.from(new Set([MAIN_USER_NAME, ...draft.participants.map((item) => item.email ?? item.label)])),
    [draft.participants],
  );
  const busyMeetings = useMemo(() => meetings.filter((item) => {
    if (['cancelled', 'rejected', 'expired'].includes(item.status)) return false;
    if (item.scheduledStart.slice(0, 10) !== draft.date) return false;
    return item.participants.some((name) => participantsForContext.includes(name));
  }), [draft.date, meetings, participantsForContext]);

  const requestClose = () => {
    if (isDirty) setConfirmClose(true);
    else onClose();
  };

  const handleDateChange = (date: string) => {
    const previousDefaultEnd = shiftDate(draft.date, 30);
    setDraft((prev) => ({ ...prev, date }));
    setCustomRepeat((prev) => ({ ...prev, endDate: prev.endDate === previousDefaultEnd ? shiftDate(date, 30) : prev.endDate }));
  };

  const handleRepeatChange = (value: string) => {
    if (value === '自定义') {
      setDraft((prev) => ({ ...prev, repeatRule: '自定义' }));
      setCustomRepeat((prev) => ({ ...prev, weekdays: [selectedWeekday] }));
      return;
    }
    setDraft((prev) => ({ ...prev, repeatRule: value }));
  };

  const handleFiles = (files: FileList | null) => {
    if (!files) return;
    const incoming = Array.from(files).map((file) => file.name);
    setDraft((prev) => {
      const merged = [...prev.attachments];
      incoming.forEach((name) => {
        if (merged.length < 10 && !merged.includes(name)) merged.push(name);
      });
      if (prev.attachments.length + incoming.length > 10 || merged.length > 10) setAttachmentError('最多上传10个附件');
      else setAttachmentError('');
      return { ...prev, attachments: merged };
    });
  };

  const removeAttachment = (name: string) => {
    setAttachmentError('');
    setDraft((prev) => ({ ...prev, attachments: prev.attachments.filter((item) => item !== name) }));
  };

  const submit = () => {
    if (submitDisabled) return;
    if (meetingTypeMissing) {
      setMeetingTypeError(true);
      return;
    }
    setSubmitting(true);
    const organizer = MAIN_USER_NAME;
    const payload: ScheduleMeetingDraft = {
      title: draft.title.trim(),
      date: draft.date,
      startTime: isAllDay ? '00:00' : draft.startTime,
      endTime: isAllDay ? '23:59' : draft.endTime,
      allDay: isAllDay,
      organizer,
      participants: expandParticipantNames(draft.participants, organizer),
      onlineMeetingType: draft.onlineMeetingType,
      externalMeetingUrl: draft.onlineMeetingType === 'external' ? draft.externalMeetingUrl.trim() : undefined,
      password: draft.onlineMeetingType === 'ruyi' ? (draft.password || undefined) : undefined,
      roomId: draft.roomId || undefined,
      location: draft.roomId ? (selectedRoom?.name ?? `${draft.roomId} 会议室`) : (draft.location.trim() || undefined),
      repeatRule: draft.repeatRule === '自定义' ? customRepeatLabel : draft.repeatRule,
      reminder: draft.reminder,
      meetingType: draft.meetingType || undefined,
      description: draft.description.trim() || undefined,
      createMeeting: draft.onlineMeetingType !== 'none' || Boolean(draft.roomId),
      source: 'calendar',
    };
    createSchedule(payload);
    setSavedSnapshot(JSON.stringify(draft));
    setSubmitting(false);
    onCreated?.(payload.title);
  };

  const axisStart = 10 * 60;
  const axisEnd = 24 * 60;
  const axisDuration = axisEnd - axisStart;
  const blockStyle = (start: string, end: string) => {
    const startMinutes = Math.max(axisStart, timeToMinutes(start));
    const endMinutes = Math.min(axisEnd, timeToMinutes(end));
    return {
      top: `${((startMinutes - axisStart) / axisDuration) * 100}%`,
      height: `${Math.max(2.5, ((endMinutes - startMinutes) / axisDuration) * 100)}%`,
    };
  };

  return (
    <>
      <Modal
        open={open}
        title="创建日程"
        onClose={requestClose}
        widthClassName="max-w-[1060px]"
        zIndexClassName="z-[60]"
        bodyClassName="flex min-h-0 flex-1 overflow-hidden"
        escapeDisabled={confirmClose || batchPickerOpen || roomPickerOpen}
        footer={(
          <div className="flex items-center justify-end gap-3">
            <button type="button" onClick={requestClose} className="h-10 min-w-20 rounded-lg border border-gray-200 bg-white px-5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200">取消</button>
            <button
              type="button"
              onClick={submit}
              disabled={submitDisabled}
              className="h-10 min-w-20 rounded-lg bg-theme-500 px-5 text-sm font-semibold text-white transition-colors hover:bg-theme-600 disabled:cursor-not-allowed disabled:bg-gray-300"
            >
              {submitting ? '提交中…' : '确定'}
            </button>
          </div>
        )}
      >
        <div className="scrollbar-hover min-w-0 flex-1 overflow-y-auto px-6 py-5">
          <div className="space-y-2">
            <FieldRow label="主题" required>
              <div className="relative">
                <input
                  ref={titleInputRef}
                  value={draft.title}
                  maxLength={100}
                  onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                  placeholder="请输入日程主题"
                  className={`${inputClass} pr-16`}
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400">{draft.title.length}/100</span>
              </div>
            </FieldRow>

            <FieldRow label="时间" required>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <CalendarDays size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input type="date" value={draft.date} onChange={(event) => handleDateChange(event.target.value)} className={`${inputClass} ${nativePickerHidden} w-[168px] !pl-9`} />
                </div>
                <div className="relative">
                  <Clock size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="time"
                    value={draft.startTime}
                    disabled={isAllDay}
                    onChange={(event) => setDraft({ ...draft, startTime: event.target.value })}
                    className={`${inputClass} ${nativePickerHidden} w-[124px] !pl-9`}
                  />
                </div>
                <span className="text-sm text-gray-400">至</span>
                <div className="relative">
                  <Clock size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="time"
                    value={draft.endTime}
                    disabled={isAllDay}
                    onChange={(event) => setDraft({ ...draft, endTime: event.target.value })}
                    className={`${inputClass} ${nativePickerHidden} w-[124px] !pl-9`}
                  />
                </div>
                <label className="ml-auto flex shrink-0 items-center gap-2 text-sm text-gray-600">
                  <input
                    type="checkbox"
                    checked={draft.allDay}
                    onChange={(event) => setDraft({ ...draft, allDay: event.target.checked })}
                    className="h-4 w-4 accent-theme-500"
                  />
                  全天
                </label>
              </div>
              {invalidTime && <p className="mt-1 text-xs text-red-500">结束时间必须晚于开始时间</p>}
            </FieldRow>

            <FieldRow label="周期" required>
              <Select value={repeatMode} onChange={handleRepeatChange} options={repeatOptions} />
              {draft.repeatRule === '自定义' && (
                <div className="mt-2 rounded-lg border border-gray-100 bg-gray-50 p-3">
                  <div className="flex flex-wrap items-center gap-2 text-sm text-gray-600">
                    <span>每</span>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={customRepeat.interval}
                      onChange={(event) => setCustomRepeat((prev) => ({ ...prev, interval: event.target.value }))}
                      className="h-8 w-14 rounded border border-gray-200 bg-white px-2 text-center text-sm outline-none focus:border-theme-500"
                    />
                    <select
                      value={customRepeat.unit}
                      onChange={(event) => setCustomRepeat((prev) => ({ ...prev, unit: event.target.value as RepeatUnit }))}
                      className="h-8 rounded border border-gray-200 bg-white px-2 text-sm outline-none focus:border-theme-500"
                    >
                      {(['天', '周', '月', '年'] as RepeatUnit[]).map((unit) => <option key={unit} value={unit}>{unit}</option>)}
                    </select>
                    <span>，截至</span>
                    <input
                      type="date"
                      value={customRepeat.endDate}
                      min={draft.date}
                      onChange={(event) => setCustomRepeat((prev) => ({ ...prev, endDate: event.target.value }))}
                      className="h-8 rounded border border-gray-200 bg-white px-2 text-sm outline-none focus:border-theme-500"
                    />
                  </div>
                  {customRepeat.unit === '周' && (
                    <div className="mt-2 flex items-center gap-1.5">
                      {repeatWeekdayOptions.map((weekday) => {
                        const selected = customRepeat.weekdays.includes(weekday);
                        return (
                          <button
                            key={weekday}
                            type="button"
                            onClick={() => setCustomRepeat((prev) => {
                              const exists = prev.weekdays.includes(weekday);
                              const next = exists ? prev.weekdays.filter((item) => item !== weekday) : [...prev.weekdays, weekday];
                              return { ...prev, weekdays: next.length > 0 ? next : [weekday] };
                            })}
                            className={`h-7 w-7 rounded text-xs transition-colors ${selected ? 'bg-theme-500 font-medium text-white' : 'bg-white text-gray-500 ring-1 ring-gray-200 hover:text-theme-600'}`}
                          >
                            {weekday}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </FieldRow>

            <FieldRow label="参与者">
              <ParticipantSelector
                value={draft.participants}
                onChange={(participants) => setDraft({ ...draft, participants })}
                organizerName={MAIN_USER_NAME}
                placeholder="请选择参与者"
                batchTriggerLabel="批量添加"
                onBatchOpenChange={setBatchPickerOpen}
              />
            </FieldRow>

            <FieldRow label="提醒" required>
              <Select value={draft.reminder} onChange={(value) => setDraft({ ...draft, reminder: value })} options={reminderOptions} />
            </FieldRow>

            {meetingTypeRequired && (
              <FieldRow label="会议类型" required>
                <Select
                  value={draft.meetingType}
                  onChange={(value) => setDraft({ ...draft, meetingType: value })}
                  options={meetingTypeOptions}
                  placeholder="请选择会议类型"
                />
                {meetingTypeError && meetingTypeMissing && <p className="mt-1 text-xs text-red-500">会议类型为必填项，请选择</p>}
              </FieldRow>
            )}

            <FieldRow label="会议方式">
              <div className="grid gap-2 sm:grid-cols-3">
                {(['none', 'ruyi', 'external'] as OnlineMeetingType[]).map((type) => {
                  const selected = draft.onlineMeetingType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setDraft({ ...draft, onlineMeetingType: type })}
                      className={`flex h-10 items-center gap-2 rounded-md border px-3 text-left text-sm transition-colors ${selected ? 'border-theme-500 bg-theme-50 font-medium text-theme-700' : 'border-gray-200 bg-white text-gray-600 hover:border-theme-200 hover:text-theme-700'}`}
                    >
                      <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${selected ? 'border-theme-600 bg-theme-600' : 'border-gray-300'}`}>
                        {selected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                      </span>
                      {type === 'ruyi' && <Video size={14} className="shrink-0" />}
                      <span className="truncate">{onlineTypeLabels[type]}</span>
                    </button>
                  );
                })}
              </div>
              {draft.onlineMeetingType === 'ruyi' && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg bg-theme-50 px-3 py-2 text-xs text-theme-700">
                    <Info size={14} className="shrink-0" />
                    <span className="truncate">保存后将创建如意会议，参与人通过如意会议入会</span>
                  </div>
                  <input
                    value={draft.password}
                    onChange={(event) => setDraft({ ...draft, password: event.target.value.replace(/\D/g, '').slice(0, 6) })}
                    inputMode="numeric"
                    placeholder="会议密码（选填，6位数字）"
                    className={`${inputClass} w-[220px] shrink-0`}
                  />
                </div>
              )}
              {draft.onlineMeetingType === 'external' && (
                <div className="mt-2">
                  <input
                    value={draft.externalMeetingUrl}
                    onChange={(event) => setDraft({ ...draft, externalMeetingUrl: event.target.value })}
                    placeholder="请输入会议链接，例如 https://..."
                    className={inputClass}
                  />
                  {invalidExternalUrl && draft.externalMeetingUrl && <p className="mt-1 text-xs text-red-500">请输入以 http:// 或 https:// 开头的会议链接</p>}
                </div>
              )}
            </FieldRow>

            <FieldRow label="会议室">
              {draft.roomId ? (
                <div className="flex h-10 items-center justify-between gap-3 rounded-md border border-gray-200 bg-white px-3 text-sm">
                  <button type="button" onClick={() => setRoomPickerOpen(true)} className="min-w-0 truncate text-left text-gray-800 hover:text-theme-700">
                    {selectedRoom?.name ?? `${draft.roomId} 会议室`}
                  </button>
                  <button type="button" onClick={() => setDraft({ ...draft, roomId: '' })} title="移除会议室" className="shrink-0 text-gray-400 hover:text-gray-600">
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <button type="button" onClick={() => setRoomPickerOpen(true)} className={`${inputClass} flex items-center justify-between text-left !text-gray-400`}>
                  <span>选择会议室</span>
                  <ChevronDown size={16} className="shrink-0" />
                </button>
              )}
            </FieldRow>

            <FieldRow label="地点">
              <div className="relative">
                <MapPin size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  value={draft.roomId ? (selectedRoom?.name ?? `${draft.roomId} 会议室`) : draft.location}
                  disabled={Boolean(draft.roomId)}
                  onChange={(event) => setDraft({ ...draft, location: event.target.value })}
                  placeholder={draft.roomId ? '' : '请输入日程地点'}
                  className={`${inputClass} !pl-9`}
                />
              </div>
            </FieldRow>

            {draft.roomId === '2210' && (
              <FieldRow label="">
                <div ref={approvalRef} className="rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-3">
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-amber-800">
                    <Info size={14} /> 2210 会议室需审批，请填写预约缘由
                  </div>
                  <div className="flex items-center gap-4 text-sm text-gray-700">
                    {['工会活动', '党员活动'].map((reason) => (
                      <label key={reason} className="flex items-center gap-1.5">
                        <input type="radio" checked={draft.reason === reason} onChange={() => setDraft({ ...draft, reason })} className="accent-theme-500" />
                        {reason}
                      </label>
                    ))}
                  </div>
                  <input
                    value={draft.reason === '工会活动' ? draft.unionChair : draft.partySecretary}
                    onChange={(event) => setDraft(draft.reason === '工会活动' ? { ...draft, unionChair: event.target.value } : { ...draft, partySecretary: event.target.value })}
                    placeholder={draft.reason === '工会活动' ? '请选择分工会主席' : '请选择党支部书记'}
                    className={`${inputClass} mt-2`}
                  />
                </div>
              </FieldRow>
            )}

            <FieldRow label="描述">
              <div className="relative">
                <textarea
                  value={draft.description}
                  maxLength={500}
                  onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                  placeholder="请输入日程描述"
                  className={`${inputClass} min-h-[80px] resize-y py-2.5 pb-6`}
                />
                <span className="pointer-events-none absolute bottom-1 right-2 text-xs text-gray-400">{draft.description.length}/500</span>
              </div>
            </FieldRow>

            <FieldRow label="日程附件">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(event) => {
                  handleFiles(event.target.files);
                  event.target.value = '';
                }}
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-600 transition-colors hover:border-theme-300 hover:text-theme-700"
                >
                  <Paperclip size={15} /> 添加日程附件
                </button>
                <span className="text-xs text-gray-400">最多上传10个</span>
              </div>
              {attachmentError && <p className="mt-1 text-xs text-red-500">{attachmentError}</p>}
              {draft.attachments.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {draft.attachments.map((name) => (
                    <span key={name} className="inline-flex max-w-[220px] items-center gap-1 rounded bg-gray-50 px-2 py-1 text-xs text-gray-600">
                      <Paperclip size={12} className="shrink-0 text-gray-400" />
                      <span className="truncate" title={name}>{name}</span>
                      <button type="button" onClick={() => removeAttachment(name)} title={`移除${name}`} className="shrink-0 rounded p-0.5 text-gray-400 hover:bg-gray-200 hover:text-gray-600">
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </FieldRow>
          </div>
        </div>

        <aside className="hidden min-h-0 w-[330px] shrink-0 flex-col border-l border-gray-100 lg:flex">
          <div className="flex shrink-0 items-center gap-1.5 border-b border-gray-100 px-4 py-3">
            <button type="button" onClick={() => handleDateChange(today())} className="h-8 shrink-0 rounded border border-gray-200 px-2.5 text-xs font-medium text-gray-600 hover:bg-gray-50">今天</button>
            <button type="button" onClick={() => handleDateChange(shiftDate(draft.date, -1))} title="前一天" className="flex h-8 w-8 shrink-0 items-center justify-center rounded text-gray-500 hover:bg-gray-50"><ChevronLeft size={18} /></button>
            <button type="button" onClick={() => handleDateChange(shiftDate(draft.date, 1))} title="后一天" className="flex h-8 w-8 shrink-0 items-center justify-center rounded text-gray-500 hover:bg-gray-50"><ChevronRight size={18} /></button>
            <span className="ml-1 min-w-0 truncate text-sm font-semibold text-gray-800">{formatDateLabel(draft.date)}</span>
          </div>
          <div className="flex shrink-0 items-center gap-3 border-b border-gray-100 px-5 py-3">
            <span className="w-11 shrink-0 text-xs text-gray-400">GMT+8</span>
            <img src={MAIN_USER_AVATAR} alt={MAIN_USER_NAME} className="h-9 w-9 shrink-0 rounded-full object-cover" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-gray-800">{MAIN_USER_NAME}</div>
              <div className="mt-1 flex flex-wrap items-center gap-1">
                {draft.participants.slice(0, 2).map((item) => (
                  <span key={item.id} className="max-w-[90px] truncate rounded bg-gray-100 px-1.5 py-0.5 text-[10px] text-gray-500">{item.label}</span>
                ))}
                {draft.participants.length > 2 && <span className="text-[10px] text-gray-400">+{draft.participants.length - 2}</span>}
                {draft.participants.length === 0 && <span className="text-[10px] text-gray-400">添加参与者后显示忙闲</span>}
              </div>
            </div>
          </div>
          <div className="scrollbar-hover min-h-0 flex-1 overflow-y-auto px-5 pb-3 pt-2">
            <div className="relative ml-14 mr-2">
              {Array.from({ length: 14 }, (_, index) => 10 + index).map((hour) => (
                <div key={hour} className="relative h-[38px] border-b border-gray-100">
                  <span className="absolute -left-14 -top-2 text-xs text-gray-400">{pad(hour)}:00</span>
                </div>
              ))}
              {!isAllDay && (
                <div className="absolute left-0 right-2 overflow-hidden rounded-md border-l-2 border-theme-500 bg-theme-50/80 px-2 py-0.5 text-[11px] leading-4 text-theme-800" style={blockStyle(draft.startTime, draft.endTime)}>
                  <div className="truncate font-medium">{draft.title || '当前日程'}</div>
                  <div>{draft.startTime}-{draft.endTime}</div>
                </div>
              )}
              {busyMeetings.map((item) => (
                <div
                  key={item.id}
                  className="absolute left-0 right-2 overflow-hidden rounded-md bg-gray-200/70 px-2 py-0.5 text-[10px] leading-4 text-gray-600"
                  style={blockStyle(item.scheduledStart.slice(11, 16), item.scheduledEnd.slice(11, 16))}
                  title={`${item.title} ${item.scheduledStart.slice(11, 16)}-${item.scheduledEnd.slice(11, 16)}`}
                >
                  <div className="truncate">{item.title}</div>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </Modal>

      <RoomPickerDialog
        open={roomPickerOpen}
        rooms={scheduleRoomPickerItems}
        date={draft.date}
        startTime={isAllDay ? '00:00' : draft.startTime}
        endTime={isAllDay ? '23:59' : draft.endTime}
        selectedRoomId={draft.roomId}
        onSelect={(roomId) => setDraft({ ...draft, roomId })}
        onClose={() => setRoomPickerOpen(false)}
      />

      <Modal
        open={confirmClose}
        title="放弃未保存的修改？"
        onClose={() => setConfirmClose(false)}
        widthClassName="max-w-[480px]"
        footer={(
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setConfirmClose(false)} className="h-10 rounded-lg border border-gray-200 bg-white px-5 text-sm font-medium text-gray-700 hover:bg-gray-50">继续编辑</button>
            <button type="button" onClick={() => { setConfirmClose(false); onClose(); }} className="h-10 rounded-lg bg-theme-500 px-5 text-sm font-medium text-white hover:bg-theme-600">放弃修改</button>
          </div>
        )}
      >
        <p className="px-6 py-5 text-sm leading-6 text-gray-600">当前内容尚未保存，关闭后本次修改将丢失。</p>
      </Modal>
    </>
  );
}

function FieldRow({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[84px_minmax(0,1fr)] items-start gap-x-4">
      <span className="whitespace-nowrap pt-2.5 text-right text-sm text-gray-600">
        {required && <span className="mr-1 text-red-500">*</span>}
        {label}{label ? '：' : ''}
      </span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function Select({ value, onChange, options, placeholder }: { value: string; onChange: (value: string) => void; options: string[]; placeholder?: string }) {
  return (
    <div className="relative">
      <select value={value} onChange={(event) => onChange(event.target.value)} className={`${inputClass} appearance-none pr-9`}>
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
      <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" />
    </div>
  );
}
