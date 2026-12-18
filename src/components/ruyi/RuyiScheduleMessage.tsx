import { useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { MAIN_USER_NAME, RUYI_ASSISTANT_AVATAR } from '../../data/people';
import { createMessage } from '../../services/ruyiMockRuntime';
import { useMeetingStore } from '../../store/meetingStore';
import { useRuyiStore } from '../../store/ruyiStore';
import type { RuyiMessage } from '../../types/ruyi';
import ChatMessageRow from '../messages/ChatMessageRow';
import RuyiImCard from './RuyiImCard';

const inputClass = 'mt-1 block w-full min-w-0 rounded-lg border border-gray-200 bg-transparent px-2.5 py-2 text-sm text-gray-900 focus:border-theme-500 dark:border-gray-600 dark:text-gray-100';

export default function RuyiScheduleMessage({ message, footer }: { message: RuyiMessage; footer: ReactNode }) {
  const navigate = useNavigate();
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('10:00');
  const [title, setTitle] = useState('');
  const form = message.scheduleForm;
  const result = message.scheduleResult;
  const exists = useMeetingStore(state => !!result && state.calendarEvents.some(event => event.id === result.eventId));

  if (result) {
    const open = () => navigate('/pc_client/calendar', {
      state: { scheduleNotice: { eventId: result.eventId, date: result.date, openDetail: true } },
    });
    return <RuyiImCard title={exists ? '日程已创建' : '日程已删除'} content={message.content}
      open={exists ? open : undefined} actions={exists ? [{ label: '查看日程详情', run: open }] : []} footer={footer} />;
  }
  if (!form) return null;
  if (form.status !== 'draft') {
    return <div className="text-center text-xs text-gray-500">创建日程 · {form.status === 'submitted' ? '已提交' : '已取消'}</div>;
  }

  const invalidTime = !!start && !!end && end <= start;
  function finish(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const store = useRuyiStore.getState();
    const current = store.messages[message.id];
    if (current?.scheduleForm?.status !== 'draft') return;
    const { conversationId } = current;
    if (!event) {
      store.updateMessage({ ...current, scheduleForm: { ...current.scheduleForm, status: 'cancelled' } });
      store.sendUserMessage(conversationId, '取消创建日程');
      store.appendAssistantMessage(createMessage(conversationId, 'assistant', 'text', '已取消创建日程。'));
      return;
    }
    const data = new FormData(event.currentTarget);
    const date = String(data.get('date') || '');
    const location = String(data.get('location') || '').trim();
    if (!title.trim() || !date || !start || !end || invalidTime) return;
    const eventId = 'calendar-' + current.id;
    useMeetingStore.getState().addCalendarEvent({
      id: eventId, type: 'other', category: 'personal', title: title.trim(), date, location,
      startTime: start, endTime: end, organizer: MAIN_USER_NAME,
    });
    store.updateMessage({ ...current, scheduleForm: { ...current.scheduleForm, status: 'submitted' } });
    store.sendUserMessage(conversationId, '创建日程：' + title.trim());
    const summary = [title.trim(), date + ' ' + start + '–' + end, location].filter(Boolean).join('\n');
    store.appendAssistantMessage(createMessage(conversationId, 'assistant', 'text', summary, {
      templateId: 'T05', scheduleResult: { eventId, title: title.trim(), date, start, end, location },
    }));
  }

  return (
    <ChatMessageRow card avatar={RUYI_ASSISTANT_AVATAR} name="如意助手">
      <form aria-label="创建日程" onSubmit={finish}
        className="w-full rounded-xl rounded-tl-none border border-gray-200 bg-white text-sm text-gray-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300">
        <div className="space-y-3 p-4">
          <h3 className="text-base font-semibold text-gray-900 dark:text-white">创建日程</h3>
          <label className="block">日程主题
            <input required maxLength={100} value={title} onChange={e => setTitle(e.target.value)} placeholder="请输入日程主题" className={inputClass} />
          </label>
          <label className="block">日期
            <input name="date" type="date" required defaultValue={form.date} className={inputClass} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="min-w-0">开始时间<input required type="time" value={start} onChange={e => setStart(e.target.value)} className={inputClass} /></label>
            <label className="min-w-0">结束时间<input required type="time" value={end} onChange={e => setEnd(e.target.value)} className={inputClass} /></label>
          </div>
          {invalidTime && <p role="alert" className="text-xs text-red-600">结束时间须晚于开始时间</p>}
          <label className="block">地点（选填）
            <input name="location" maxLength={120} placeholder="请输入地点" className={inputClass} />
          </label>
        </div>
        <div className="flex divide-x divide-gray-200 border-t border-gray-200 dark:divide-gray-700 dark:border-gray-700">
          <button type="button" className="h-11 flex-1" onClick={() => finish()}>取消</button>
          <button type="submit" disabled={!title.trim() || invalidTime || !start || !end}
            className="h-11 flex-1 font-medium text-theme-600 disabled:cursor-not-allowed disabled:opacity-40 dark:text-theme-300">创建日程</button>
        </div>
      </form>
    </ChatMessageRow>
  );
}
