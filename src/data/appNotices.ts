/**
 * 「i吉祥」应用消息数据层（前端模拟）：
 * - 生产者：管理后台动作（如卡片审批通过）向申请人推送一条通知；
 * - 消费者：客户端消息页把同一份数据渲染为「i吉祥」应用会话；
 * - 与 feedbackConversations 同一套「localStorage + 自定义事件」共享模式，避免两端各自维护消息。
 */
import ijxAppIcon from '../assets/ijx-app-icon.png';

/** 「i吉祥」应用标识（消息页会话名与头像由此派生，不硬编码字符串） */
export const IJX_APP_ID = 'app-ijx';
export const IJX_APP_NAME = 'i吉祥';
/** 应用头像：品牌 LOGO（App/客户端「i吉祥」统一使用；门户与后台不套用此标识） */
export const IJX_APP_AVATAR = ijxAppIcon;
/** 头像图片缺失时的文字兜底（如系统级图片加载失败） */
export const IJX_APP_ICON = '吉';
export const IJX_APP_DESC = '卡片申请、审批结果与平台通知';

export type AppNotice = {
  id: string;
  /** 归属应用，默认为「i吉祥」 */
  appId: string;
  /** 消息正文（纯文本，单条一条通知） */
  text: string;
  /** 展示时间 YYYY-MM-DD HH:mm */
  time: string;
  /** 排序与已读判定用的时间戳 */
  ts: number;
  /** 客户端是否已读 */
  read: boolean;
};

const STORAGE_KEY = 'ijx-app-notices-v1';
export const APP_NOTICES_EVENT = 'ijx-app-notices-change';

const pad = (value: number) => String(value).padStart(2, '0');
const nowText = () => {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
};

const canUseStorage = () => typeof window !== 'undefined' && Boolean(window.localStorage);

const readAll = (): AppNotice[] => {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((entry): entry is Partial<AppNotice> => Boolean(entry) && typeof entry.text === 'string')
      .map((entry, index) => ({
        id: typeof entry.id === 'string' && entry.id ? entry.id : `notice-legacy-${index}`,
        appId: typeof entry.appId === 'string' && entry.appId ? entry.appId : IJX_APP_ID,
        text: entry.text as string,
        time: typeof entry.time === 'string' ? entry.time : nowText(),
        ts: typeof entry.ts === 'number' ? entry.ts : Date.now() - index * 60_000,
        read: entry.read === true,
      }));
  } catch {
    return [];
  }
};

const writeAll = (notices: AppNotice[]) => {
  if (!canUseStorage()) return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(notices));
  window.dispatchEvent(new Event(APP_NOTICES_EVENT));
};

/** 推送一条应用消息（默认投递到「i吉祥」），返回写入的记录 */
export const pushAppNotice = (input: { text: string; appId?: string }): AppNotice | null => {
  const text = input.text.trim();
  if (!text) return null;
  const notice: AppNotice = {
    id: `notice-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    appId: input.appId ?? IJX_APP_ID,
    text,
    time: nowText(),
    ts: Date.now(),
    read: false,
  };
  writeAll([notice, ...readAll()]);
  return notice;
};

/** 读取应用消息（新到旧） */
export const getAppNotices = (appId: string = IJX_APP_ID): AppNotice[] =>
  readAll()
    .filter(notice => notice.appId === appId)
    .sort((a, b) => b.ts - a.ts);

export const getUnreadAppNoticeCount = (appId: string = IJX_APP_ID): number =>
  getAppNotices(appId).filter(notice => !notice.read).length;

/** 全部标记为已读（打开会话时调用） */
export const markAppNoticesRead = (appId: string = IJX_APP_ID) => {
  const all = readAll();
  if (!all.some(notice => notice.appId === appId && !notice.read)) return;
  writeAll(all.map(notice => (notice.appId === appId ? { ...notice, read: true } : notice)));
};

/** 清空应用消息（二次确认后调用） */
export const clearAppNotices = (appId: string = IJX_APP_ID) => {
  const all = readAll();
  if (!all.some(notice => notice.appId === appId)) return;
  writeAll(all.filter(notice => notice.appId !== appId));
};

/** 订阅应用消息变更（自定义事件 + 跨标签 storage） */
export const subscribeAppNotices = (listener: () => void): (() => void) => {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) listener();
  };
  window.addEventListener(APP_NOTICES_EVENT, listener);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(APP_NOTICES_EVENT, listener);
    window.removeEventListener('storage', onStorage);
  };
};
