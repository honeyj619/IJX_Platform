import { getDemoPerson } from './people';
import { IJX_APP_AVATAR, IJX_APP_NAME, type AppNotice } from './appNotices';

function appIcon(color: string, path: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="${color}"/><path d="${path}" stroke="white" stroke-width="1.8" fill="none" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}

export const noticeApps = {
  ijx: { id: -200, name: IJX_APP_NAME + '通知', avatar: IJX_APP_AVATAR },
  process: { id: 2, name: '流程审批', avatar: appIcon('#7857CE', 'M10 7h12v18H10z M13 12h6 M13 18l2 2 4-5') },
  schedule: { id: 3, name: '日程与会议', avatar: appIcon('#E88637', 'M7 9h18v16H7z M7 14h18 M12 7v4 M20 7v4 M12 19h3') },
  attendance: { id: 4, name: '考勤', avatar: appIcon('#159A83', 'M25 16a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M16 11v5l4 2') },
  mail: { id: -205, name: '邮件', avatar: appIcon('#3575DE', 'M6 9h20v14H6z M6 10l10 8 10-8') },
  service: { id: -202, name: '员工服务', avatar: appIcon('#DD5678', 'M7 12h18v5H7z M9 17v8h14v-8 M16 12v13 M16 12C4 12 12 1 16 12C28 12 20 1 16 12') },
};
export type NoticeApp = keyof typeof noticeApps;
export const noticeAppKeys = Object.keys(noticeApps) as NoticeApp[];

// 支持范围表示规划能力，具体接入场景由各消息应用配置。
export const messageTemplateCatalog = {
  T01: { name: '普通通知', priority: 'P0', im: '支持', assistant: true },
  T02: { name: '业务待处理', priority: 'P0', im: '支持', assistant: true },
  T03: { name: '时间事件', priority: 'P0', im: '支持', assistant: true },
  T04: { name: '时效提醒', priority: 'P0', im: '支持', assistant: true },
  T05: { name: '业务结果', priority: 'P0', im: '支持', assistant: true },
  T06: { name: '异常告警', priority: 'P1', im: '支持', assistant: true },
  T07: { name: '内容互动', priority: 'P1', im: '支持', assistant: true },
  T08: { name: '汇总摘要', priority: 'P0', im: '支持', assistant: true },
  T09: { name: '表单录入', priority: 'P0', im: '按需扩展', assistant: true },
  T10: { name: '操作确认', priority: 'P1', im: '支持', assistant: true },
  T11: { name: '文件成果', priority: 'P1', im: '支持', assistant: true },
  T12: { name: '任务进度', priority: 'P1', im: '按需扩展', assistant: true },
} as const;
export type MessageTemplateId = keyof typeof messageTemplateCatalog;

export interface NoticeCard {
  templateId: MessageTemplateId;
  messageId: string;
  businessId: string;
  sourceApp: NoticeApp;
  eventType: string;
  title: string;
  content?: string;
  fields?: Record<string, string>;
  status?: string;
  summary?: string;
  action?: string;
  target?: 'meeting' | 'calendar';
  destination?: string;
  date?: string;
  time?: string;
}

const approval = { templateId: 'T02', sourceApp: 'process' } as const;
const schedule = { templateId: 'T03', sourceApp: 'schedule', target: 'calendar' } as const;
const meeting = { ...schedule, target: 'meeting' } as const;
const personal = {
  ...schedule, businessId: 'calendar-demo-schedule', content: 'ijx开发沟通', date: '2026-11-25',
} as const;
export const noticeTemplates: NoticeCard[] = [
  {
    templateId: 'T01', messageId: 'release', businessId: 'version-2.5', sourceApp: 'ijx', eventType: 'release',
    title: '新版本已就绪', content: '版本 2.5 已发布，优化了消息搜索和日程提醒。',
    action: '查看更新内容', destination: '版本更新',
  },
  {
    ...approval, messageId: 'pending', businessId: 'leave-01', eventType: 'pending',
    title: '您有一条新的待审批', content: '年假申请', status: '待审批',
    fields: { 申请人: getDemoPerson(1), 请假时间: '明天 09:00–18:00', 时长: '1 天' },
    action: '查看并处理',
  },
  {
    ...approval, messageId: 'processed', businessId: 'expense-02', eventType: 'processed',
    title: '差旅报销申请', status: '已处理', fields: { 申请人: getDemoPerson(2), 金额: '¥1,280.00', 审批结果: '已通过' },
    action: '查看详情',
  },
  {
    ...approval, messageId: 'invalid', businessId: 'purchase-03', eventType: 'withdrawn',
    title: '办公用品采购申请', status: '已失效', fields: { 申请人: getDemoPerson(4), 原因: '申请人已撤回' },
    action: '查看详情',
  },
  {
    templateId: 'T05', sourceApp: 'process', messageId: 'approval-result', businessId: 'expense-03', eventType: 'approved',
    title: '您的差旅报销申请已通过', status: '已通过',
    fields: { 报销金额: '¥860.00', 审批人: getDemoPerson(3), 完成时间: '今天 10:20' },
    action: '查看详情',
  },
  {
    templateId: 'T08', sourceApp: 'process', messageId: 'todo-digest', businessId: 'process-today', eventType: 'digest',
    title: '今日待办统计', summary: '共 3 项待办，其中 2 项已等待超过 24 小时。',
    fields: { 待审批: '1 项', 待填写: '1 项', 待确认: '1 项' }, action: '查看待办',
  },
  {
    ...schedule, messageId: 'schedule-invite', businessId: 'calendar-demo-invitation', eventType: 'invite',
    title: '您收到一条日程邀请', content: '员工服务体验走访', date: '2026-11-25',
    fields: { 时间: '11月25日 09:30–10:30', 地点: '6404 会议室', 邀请人: getDemoPerson(4) },
    action: '查看详情',
  },
  {
    ...personal, templateId: 'T05', messageId: 'schedule-accepted', eventType: 'accepted',
    title: getDemoPerson(1) + '已接受您的日程邀请',
    fields: { 时间: '11月25日 13:30–15:30', 地点: '6404 会议室' }, action: '查看详情',
  },
  {
    ...personal, templateId: 'T05', messageId: 'schedule-declined', eventType: 'declined',
    title: getDemoPerson(2) + '已拒绝您的日程邀请',
    fields: { 时间: '11月25日 13:30–15:30', 原因: '与部门培训时间冲突' }, action: '查看详情',
  },
  {
    ...personal, messageId: 'schedule-change', eventType: 'changed',
    title: '日程时间已变更',
    fields: { 原定时间: '11月25日 13:00–15:00', 最新时间: '11月25日 13:30–15:30', 地点: '6404 会议室' },
    action: '查看详情',
  },
  {
    ...schedule, messageId: 'schedule-cancel', businessId: 'cancelled-visit', eventType: 'cancelled',
    title: '日程已取消', content: '园区现场走访', date: '2026-11-25',
    fields: { 原定时间: '11月25日 16:00–17:00', 原因: '园区临时闭园' },
  },
  {
    ...personal, messageId: 'schedule-start', eventType: 'starting',
    title: '日程将在 15 分钟后开始',
    fields: { 时间: '11月25日 13:30–15:30', 地点: '6404 会议室' }, action: '查看详情',
  },
  {
    ...meeting, messageId: 'invite', businessId: 'meeting-demo-others', eventType: 'invite',
    title: getDemoPerson(9) + '邀请您参加会议', content: '跨部门协作沟通会',
    date: '2026-11-06', fields: { 时间: '11月6日 16:00–17:00', 会议号: '745 118 902' },
    action: '查看详情',
  },
  {
    ...meeting, templateId: 'T05', messageId: 'accepted', businessId: 'meeting-demo-cancellable', eventType: 'accepted',
    title: getDemoPerson(3) + '已接受您的会议邀请', content: '新产品发布会筹备会',
    date: '2026-11-05', fields: { 时间: '11月5日 14:00–15:00', 地点: '6404 会议室' }, action: '查看详情',
  },
  {
    ...meeting, templateId: 'T05', messageId: 'declined', businessId: 'meeting-demo-exportable', eventType: 'declined',
    title: getDemoPerson(10) + '已拒绝您的会议邀请', content: '客户调研总结会',
    date: '2026-10-29', fields: { 时间: '10月29日 09:30–10:30', 原因: '已安排客户拜访' }, action: '查看详情',
  },
  {
    ...meeting, messageId: 'change', businessId: 'meeting-weekly-sync', eventType: 'changed',
    title: '会议安排已变更', content: '工作门户体验优化周会',
    date: '2026-10-31', fields: { 原定时间: '10月31日 09:00–10:00', 最新时间: '10月31日 10:00–11:00', 地点: '6407 会议室' }, action: '查看详情',
  },
  {
    ...meeting, messageId: 'cancel', businessId: 'cancelled-weekly', eventType: 'cancelled',
    title: '会议已取消', content: '运营周例会', date: '2026-11-05',
    fields: { 原定时间: '11月5日 16:00–17:00', 原因: '议题合并至月度例会' },
  },
  {
    ...meeting, messageId: 'start', businessId: 'meeting-q4-planning', eventType: 'starting',
    title: '会议即将开始', content: 'Q4 产品规划讨论会', date: '2026-10-30',
    fields: { 开始时间: '10月30日 14:00', 会议号: '418 919 635' }, action: '加入会议',
  },
  {
    templateId: 'T04', messageId: 'attendance-expired', businessId: 'attendance-yesterday', sourceApp: 'attendance', eventType: 'expired',
    title: '昨日上班打卡提醒', status: '已过期', fields: { 截止时间: '昨天 09:00' },
  },
  {
    templateId: 'T04', messageId: 'attendance', businessId: 'attendance-today', sourceApp: 'attendance', eventType: 'reminder',
    title: '今日上班尚未打卡', fields: { 截止时间: '09:00' }, action: '立即打卡',
  },
  {
    templateId: 'T05', messageId: 'benefits', businessId: 'points-01', sourceApp: 'service', eventType: 'credited',
    title: '福利已到账', content: '本月餐补已发放至您的福利账户。', fields: { 到账金额: '¥300.00' },
    action: '查看福利', destination: '员工福利',
  },
  {
    templateId: 'T06', messageId: 'operations', businessId: 'sync-01', sourceApp: 'ijx', eventType: 'alert',
    title: '运维告警：组织架构同步异常', content: '本次同步有 3 条部门记录未更新，请核对后重新同步。',
    fields: { 异常原因: '部门编码重复', 影响范围: '通讯录部门信息' },
    action: '查看异常详情', destination: '运维告警',
  },
  {
    templateId: 'T01', messageId: 'new-mail', businessId: 'mail-01', sourceApp: 'mail', eventType: 'received',
    title: '您收到一封新邮件', content: '关于本周服务保障工作安排的通知',
    fields: { 发件人: getDemoPerson(6), 摘要: '请各部门核对值班安排，并于今天下班前反馈。' },
    action: '查看邮件',
  },
  {
    templateId: 'T08', sourceApp: 'mail', messageId: 'mail-digest', businessId: 'mail-unread', eventType: 'digest',
    title: '未读邮件汇总', summary: '共有 8 封未读邮件，其中 2 封为重要邮件。',
    fields: { 重要邮件: '2 封', 普通邮件: '6 封', 最新邮件: '关于本周服务保障工作安排的通知' },
    action: '查看未读邮件', destination: '未读邮件',
  },
  {
    templateId: 'T07', messageId: 'comment', businessId: 'report-01', sourceApp: 'service', eventType: 'comment',
    title: getDemoPerson(5) + '评论了您的汇报', content: '请补充各部门的试点反馈和下周的推广计划。',
    fields: { 关联汇报: '员工服务试点推广周报' }, action: '查看并回复', destination: '工作汇报',
  },
  {
    templateId: 'T07', messageId: 'service-reply', businessId: 'service-01', sourceApp: 'service', eventType: 'reply',
    title: getDemoPerson(5) + '回复了您的服务咨询', content: '本月餐补已发放，可在福利账户的收支明细中查询。',
    fields: { 关联咨询: '如何查询餐补发放记录？' }, action: '查看并回复',
  },
  {
    templateId: 'T08', messageId: 'agenda', businessId: 'calendar-demo-meeting-weekly', sourceApp: 'schedule', target: 'calendar', eventType: 'digest',
    title: '明日日程', time: '10月30日 18:00', date: '2026-10-31', summary: '共 1 项安排 · 会议 1 场',
    fields: { 会议: '工作门户体验优化周会', 时间: '10月31日 10:00–11:00', 地点: '6407 会议室' },
    action: '查看明日日程',
  },
];

export function noticeCards(app: NoticeApp, notices: AppNotice[] = []): NoticeCard[] {
  const cards = noticeTemplates.filter(card => card.sourceApp === app);
  if (app !== 'ijx') return cards;
  // 空白演示环境提供一条平台审批样例，收到实际推送后只展示原记录。
  const records = notices.length ? [...notices].reverse() : [
    { id: 'sample-approval', text: '你申请的卡片「部门动态」已通过审批，已展示在个人门户。', time: '' },
  ];
  for (const notice of records) {
    const approval = /审批|驳回/.test(notice.text);
    cards.push({
      templateId: approval ? 'T05' : 'T01', messageId: notice.id, businessId: notice.id,
      sourceApp: 'ijx', eventType: approval ? 'approval' : 'platform',
      title: approval ? '申请审批结果' : '平台通知', content: notice.text, time: notice.time,
      action: '查看详情', destination: approval ? '流程审批' : '平台通知',
    });
  }
  return cards;
}

export function noticePreview(app: NoticeApp, notices: AppNotice[] = []) {
  const cards = noticeCards(app, notices);
  const latest = cards[cards.length - 1];
  return app === 'ijx' ? latest.content ?? latest.title : latest.title;
}

export function noticeToast(card: NoticeCard) {
  const page = card.destination || noticeApps[card.sourceApp].name;
  return `跳转到${page}页面`;
}

export const noticeDirectory = noticeAppKeys.map(key => ({
  ...noticeApps[key],
  key,
  desc: noticePreview(key),
  keywords: noticeTemplates.filter(card => card.sourceApp === key).map(card => card.title),
}));
