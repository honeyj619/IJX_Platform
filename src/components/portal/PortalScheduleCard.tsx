import { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Video } from 'lucide-react';
import { useMeetingStore } from '../../store/meetingStore';
import type { PortalScheduleTarget } from './PortalScheduleDetailDialog';

interface Props {
  onCreate: () => void;
  onOpenDetail: (target: PortalScheduleTarget) => void;
}

const pad = (value: number) => String(value).padStart(2, '0');
const toDateString = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const shiftDate = (value: string, offset: number) => {
  const date = new Date(`${value}T00:00:00`);
  date.setDate(date.getDate() + offset);
  return toDateString(date);
};
const weekdayLabels = ['日', '一', '二', '三', '四', '五', '六'];

const eventColor = (category?: string, type?: string) => {
  if (category === 'meeting' || type === 'meeting') return 'bg-theme-500';
  if (category === 'leave' || type === 'vacation') return 'bg-amber-500';
  if (category === 'personal' || type === 'other') return 'bg-blue-500';
  return 'bg-gray-400';
};

const timeLabel = (start?: string, end?: string) => (start && end ? `${start}-${end}` : '全天');

/**
 * PC Web 首页「我的日程 / 公司会议」卡片：周视图 + 当日日程列表。
 * 点击日程/会议条目打开门户日程详情弹框；右上角加号保留创建日程入口。
 */
export default function PortalScheduleCard({ onCreate, onOpenDetail }: Props) {
  const calendarEvents = useMeetingStore((state) => state.calendarEvents);
  const meetings = useMeetingStore((state) => state.meetings);
  const [tab, setTab] = useState<'mine' | 'company'>('mine');
  const [selectedDate, setSelectedDate] = useState(() => toDateString(new Date()));
  const [weekOffset, setWeekOffset] = useState(0);

  const today = useMemo(() => toDateString(new Date()), []);
  const baseWeekStart = useMemo(() => {
    const date = new Date();
    const mondayOffset = (date.getDay() + 6) % 7;
    return shiftDate(today, -mondayOffset);
  }, [today]);
  const weekStart = shiftDate(baseWeekStart, weekOffset * 7);
  const weekDays = Array.from({ length: 7 }, (_, index) => shiftDate(weekStart, index));

  const goWeek = (offset: number) => {
    const nextOffset = weekOffset + offset;
    setWeekOffset(nextOffset);
    const nextStart = shiftDate(baseWeekStart, nextOffset * 7);
    const nextEnd = shiftDate(nextStart, 6);
    setSelectedDate(today >= nextStart && today <= nextEnd ? today : nextStart);
  };

  const resetToday = () => {
    setWeekOffset(0);
    setSelectedDate(today);
  };

  const activeMeetings = useMemo(
    () => meetings.filter((meeting) => !['cancelled', 'rejected', 'expired'].includes(meeting.status)),
    [meetings],
  );
  const hasEntry = (date: string) => calendarEvents.some((event) => event.date === date)
    || activeMeetings.some((meeting) => meeting.scheduledStart.slice(0, 10) === date);

  const mineEvents = useMemo(() => calendarEvents
    .filter((event) => event.date === selectedDate)
    .sort((left, right) => (left.startTime ?? '00:00').localeCompare(right.startTime ?? '00:00')), [calendarEvents, selectedDate]);
  const companyMeetings = useMemo(() => activeMeetings
    .filter((meeting) => meeting.scheduledStart.slice(0, 10) === selectedDate)
    .sort((left, right) => left.scheduledStart.localeCompare(right.scheduledStart)), [activeMeetings, selectedDate]);

  const monthLabel = `${selectedDate.slice(0, 4)}.${selectedDate.slice(5, 7)}`;
  const selectedWeekday = weekdayLabels[new Date(`${selectedDate}T00:00:00`).getDay()];

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl bg-white shadow-sm">
      <div className="flex items-center justify-between gap-2 px-5 pb-1 pt-4">
        <div className="flex items-end gap-4">
          <button
            type="button"
            onClick={() => setTab('mine')}
            className={tab === 'mine' ? 'text-lg font-bold text-gray-800' : 'pb-0.5 text-sm text-gray-400 transition-colors hover:text-gray-600'}
          >
            我的日程
          </button>
          <button
            type="button"
            onClick={() => setTab('company')}
            className={tab === 'company' ? 'text-lg font-bold text-gray-800' : 'pb-0.5 text-sm text-gray-400 transition-colors hover:text-gray-600'}
          >
            公司会议
          </button>
        </div>
        <button
          type="button"
          onClick={onCreate}
          title="新增日程"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 text-gray-400 transition-colors hover:border-theme-300 hover:text-theme-700"
        >
          <Plus size={15} />
        </button>
      </div>

      <div className="flex items-center justify-between px-5 pt-3">
        <span className="text-xs font-medium text-gray-400">{monthLabel}</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => goWeek(-1)}
            title="上一周"
            className="flex h-6 w-6 items-center justify-center rounded text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
          >
            <ChevronLeft size={13} />
          </button>
          <button
            type="button"
            onClick={resetToday}
            className={`px-1 text-xs transition-colors ${selectedDate === today && weekOffset === 0 ? 'text-theme-600' : 'text-gray-400 hover:text-theme-600'}`}
          >
            今天
          </button>
          <button
            type="button"
            onClick={() => goWeek(1)}
            title="下一周"
            className="flex h-6 w-6 items-center justify-center rounded text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
          >
            <ChevronRight size={13} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 px-4 pb-2 pt-1">
        {weekDays.map((date) => {
          const selected = date === selectedDate;
          const isToday = date === today;
          const marked = hasEntry(date);
          return (
            <button
              key={date}
              type="button"
              onClick={() => setSelectedDate(date)}
              className="flex flex-col items-center gap-0.5 rounded-lg py-1 transition-colors"
              title={`${date.slice(5, 7)}月${date.slice(8)}日 周${weekdayLabels[new Date(`${date}T00:00:00`).getDay()]}`}
            >
              <span className={`text-[11px] ${selected ? 'text-theme-600' : 'text-gray-400'}`}>
                {weekdayLabels[new Date(`${date}T00:00:00`).getDay()]}
              </span>
              <span className={`flex h-7 w-7 items-center justify-center rounded-full text-sm ${
                selected
                  ? 'bg-theme-500 font-semibold text-white'
                  : isToday
                    ? 'border border-theme-300 text-theme-700'
                    : 'text-gray-600 hover:bg-gray-100'
              }`}>
                {Number(date.slice(8))}
              </span>
              <span className={`h-1 w-1 rounded-full ${marked ? (selected ? 'bg-theme-300' : 'bg-theme-400') : 'bg-transparent'}`} />
            </button>
          );
        })}
      </div>

      <div className="mx-5 border-t border-gray-100" />

      <div className="scrollbar-hover min-h-0 flex-1 overflow-y-auto px-3 py-2">
        {tab === 'mine' ? (
          mineEvents.length > 0 ? (
            <div className="space-y-0.5">
              {mineEvents.map((event) => (
                <button
                  key={event.id}
                  type="button"
                  onClick={() => onOpenDetail({ eventId: event.id })}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left transition-colors hover:bg-gray-50"
                >
                  <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${eventColor(event.category, event.type)}`} />
                  <span className="w-[86px] shrink-0 truncate text-xs text-gray-500">{timeLabel(event.startTime, event.endTime)}</span>
                  <span className="min-w-0 flex-1 truncate text-sm text-gray-700" title={event.title}>{event.title}</span>
                  {event.meetingId && <Video size={13} className="shrink-0 text-theme-400" />}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex h-full min-h-[112px] flex-col items-center justify-center px-4 text-center">
              <CalendarDays size={28} className="text-gray-200" />
              <p className="mt-2 text-xs text-gray-400">当日暂无日程</p>
            </div>
          )
        ) : companyMeetings.length > 0 ? (
          <div className="space-y-0.5">
            {companyMeetings.map((meeting) => (
              <button
                key={meeting.id}
                type="button"
                onClick={() => onOpenDetail({ meetingId: meeting.id })}
                className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left transition-colors hover:bg-gray-50"
              >
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-theme-500" />
                <span className="w-[86px] shrink-0 truncate text-xs text-gray-500">
                  {timeLabel(meeting.scheduledStart.slice(11, 16), meeting.scheduledEnd.slice(11, 16))}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-gray-700" title={meeting.title}>{meeting.title}</span>
                  <span className="mt-0.5 block truncate text-[11px] text-gray-400">{meeting.organizer}</span>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="flex h-full min-h-[112px] flex-col items-center justify-center px-4 text-center">
            <CalendarDays size={28} className="text-gray-200" />
            <p className="mt-2 text-xs text-gray-400">当日暂无会议</p>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-gray-50 px-5 py-2 text-[11px] text-gray-400">
        <span>{selectedDate.slice(5, 7)}月{selectedDate.slice(8)}日 周{selectedWeekday}</span>
        <span>{tab === 'mine' ? `${mineEvents.length} 项日程` : `${companyMeetings.length} 场会议`}</span>
      </div>
    </div>
  );
}
