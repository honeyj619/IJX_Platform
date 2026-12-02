import { contactDirectory } from './contactDirectory';
import { getDemoPerson, MAIN_USER_NAME } from './people';

export const GLOBAL_SEARCH_CATEGORY_ORDER = [
  'people',
  'groups',
  'chat-records',
  'calendar',
  'documents',
  'todos',
  'processes',
  'business-systems',
  'system-apps',
] as const;

export type GlobalSearchCategory = (typeof GLOBAL_SEARCH_CATEGORY_ORDER)[number];
export type SystemAppAnchor = 'common' | 'agents';

export const GLOBAL_SEARCH_CATEGORY_LABELS: Record<GlobalSearchCategory, string> = {
  people: '人员',
  groups: '群聊',
  'chat-records': '聊天记录',
  calendar: '日程',
  documents: '文档',
  todos: '待办',
  processes: '流程',
  'business-systems': '业务系统',
  'system-apps': '系统应用',
};

export type GlobalSearchTarget =
  | {
      type: 'message';
      conversationId?: number;
      conversationName: string;
      conversationKind: 'person' | 'group' | 'assistant';
      messageId?: number;
    }
  | {
      type: 'route';
      path: string;
      entityId?: string | number;
    };

export interface GlobalSearchItem {
  id: string;
  category: GlobalSearchCategory;
  title: string;
  description: string;
  keywords: string[];
  target: GlobalSearchTarget;
  anchor?: SystemAppAnchor;
  /** 流程来源系统（仅 processes），用于系统类别二级筛选与分组 */
  system?: string;
  /** 流程类型：我的待办 / 已办事宜 / 我的请求（仅 processes） */
  flowType?: string;
  /** 列表行右侧日期 MM-DD（仅 processes） */
  occurredOn?: string;
  /** 日程组织人（仅 calendar） */
  organizer?: string;
  /** 日程参与人，不含组织人（仅 calendar） */
  participants?: string[];
  /** 日程开始/结束时间 YYYY-MM-DDTHH:mm（仅 calendar），时间筛选与倒序排序依据 */
  startAt?: string;
  endAt?: string;
}

export interface GlobalSearchNavigationState {
  globalSearch?: {
    requestId: string;
    query: string;
    target: GlobalSearchTarget;
    assistantQuery?: string;
  };
}

const peopleItems: GlobalSearchItem[] = contactDirectory.slice(0, 8).map(person => ({
  id: `person-${person.id}`,
  category: 'people',
  title: person.name,
  description: `${person.department} · ${person.title}`,
  keywords: [person.email, person.department, person.title, '人员', '联系人'],
  target: {
    type: 'message',
    conversationName: person.name,
    conversationKind: 'person',
  },
}));

// 流程：详情字段与待办一致（【单据类型】编号 由XX 创建于XX 当前节点：XX）；
// 来源系统 / 流程类型 / 日期用于流程 tab 的系统类别二级筛选、分组与行尾日期
type ProcessSearchSeed = [
  id: number,
  title: string,
  description: string,
  system: string,
  flowType: string,
  occurredOn: string,
];

const processSearchSeeds: ProcessSearchSeed[] = [
  [1, '项目立项申请', `【项目立项申请流程】 编号LX-2026-0021\u3000由${MAIN_USER_NAME} 创建于2026-11-28 10:30:00\u3000当前节点：2.部门负责人审批`, 'OA系统', '我的待办', '11-28'],
  [2, '合同签署授权委托书', `【合同签署授权流程】 编号QW-2026-0035\u3000由${getDemoPerson(9)} 创建于2026-11-26 15:45:00\u3000当前节点：3.法务审核`, 'OA系统', '已办事宜', '11-26'],
  [3, '预算调整申请', `【预算调整申请流程】 编号YS-2026-0018\u3000由${getDemoPerson(3)} 创建于2026-11-25 09:15:00\u3000当前节点：归档`, 'OA系统', '我的请求', '11-25'],
  [4, '用章申请', `【用章申请流程】 编号YZ-2026-0057\u3000由${getDemoPerson(16)} 创建于2026-11-20 14:02:00\u3000当前节点：1、申请人提交`, 'OA系统', '我的请求', '11-20'],
  [5, '智能办公系统开发需求', `【IT需求提报流程】 编号IT-2026-0113\u3000由${getDemoPerson(2)} 创建于2026-11-27 11:20:00\u3000当前节点：5.开发排期`, 'IT需求提报', '已办事宜', '11-27'],
  [6, '门户卡片配置需求', `【IT需求提报流程】 编号IT-2026-0118\u3000由${getDemoPerson(4)} 创建于2026-11-25 16:40:00\u3000当前节点：3.需求评审`, 'IT需求提报', '我的待办', '11-25'],
  [7, '移动端适配改造需求', `【IT需求提报流程】 编号IT-2026-0109\u3000由${getDemoPerson(0)} 创建于2026-11-21 09:05:00\u3000当前节点：归档`, 'IT需求提报', '我的请求', '11-21'],
  [8, '人事异动审批', `【人事异动流程】 编号HR-2026-0066\u3000由${getDemoPerson(14)} 创建于2026-11-24 13:30:00\u3000当前节点：2.人力资源部审核`, 'EHR', '我的待办', '11-24'],
  [9, '培训报名申请', `【培训报名流程】 编号PX-2026-0031\u3000由${getDemoPerson(15)} 创建于2026-11-22 10:10:00\u3000当前节点：归档`, 'EHR', '已办事宜', '11-22'],
  [10, '数据库巡检告警处理工单', `【故障工单流程】 编号GD-2026-0108\u3000由${getDemoPerson(12)} 创建于2026-11-23 15:07:00\u3000当前节点：4.运维主管审批`, '运维管理平台', '我的待办', '11-23'],
  [11, '系统账号权限开通申请', `【权限开通流程】 编号QX-2026-0077\u3000由${getDemoPerson(13)} 创建于2026-11-19 09:48:00\u3000当前节点：3.安全审核`, '运维管理平台', '已办事宜', '11-19'],
  [12, '差旅报销单', `【差旅报销流程】 编号BX-2026-0125\u3000由${getDemoPerson(6)} 创建于2026-11-27 18:05:00\u3000当前节点：2.财务审核`, '费控商旅', '我的待办', '11-27'],
  [13, '出差申请', `【出差申请流程】 编号CC-2026-0089\u3000由${getDemoPerson(5)} 创建于2026-11-18 08:55:00\u3000当前节点：归档`, '费控商旅', '我的请求', '11-18'],
];

// 模拟各来源系统的接口响应速度（ms，越小越先返回）：全部视图排序与流程 tab 分组顺序的依据；
// 实际接入时以接口真实响应顺序替换
const PROCESS_SYSTEM_RESPONSE_MS: Record<string, number> = {
  'OA系统': 120,
  'IT需求提报': 260,
  EHR: 410,
  运维管理平台: 560,
  费控商旅: 700,
};

const processSystemResponseMs = (system?: string) =>
  (system !== undefined ? PROCESS_SYSTEM_RESPONSE_MS[system] : undefined) ?? Number.MAX_SAFE_INTEGER;

/** 来源系统按模拟接口响应速度升序 */
export const sortProcessSystems = (systems: string[]): string[] =>
  [...systems].sort((left, right) => processSystemResponseMs(left) - processSystemResponseMs(right));

/** 流程结果按来源系统响应速度排序，同系统内按日期倒序 */
export const sortProcessSearchItems = (items: GlobalSearchItem[]): GlobalSearchItem[] =>
  [...items].sort((left, right) => {
    const delta = processSystemResponseMs(left.system) - processSystemResponseMs(right.system);
    if (delta !== 0) return delta;
    return (right.occurredOn ?? '').localeCompare(left.occurredOn ?? '');
  });

/* ------------------------------------------------------------------ *
 * 日程搜索：时间筛选与默认窗口
 * ------------------------------------------------------------------ */

/** 日程时间快捷选项：今天 / 最近一周 / 最近一个月 / 最近三个月 */
export type ScheduleTimePreset = 'today' | 'week' | 'month' | 'quarter';
/** 日程时间筛选状态：快捷选项，或手工修改日期后的自定义区间 */
export type ScheduleTimeFilter = ScheduleTimePreset | 'custom';

const pad2 = (value: number) => String(value).padStart(2, '0');
const toDateKey = (date: Date) =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
const addDays = (date: Date, days: number) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};
const addMonths = (date: Date, months: number) => {
  const next = new Date(date);
  next.setMonth(next.getMonth() + months);
  return next;
};
const startOfToday = (now: Date) => new Date(now.getFullYear(), now.getMonth(), now.getDate());

/**
 * 时间选项以当前日期为中心按周期对半取值（开始时间 / 截止时间同时带出，可手工修改）：
 * 今天 = 当天；最近一周 = 前后各 3 天；最近一个月 = 前后各 15 天；最近三个月 = 前后各 1 个月（默认）。
 */
export const buildScheduleTimeRange = (
  preset: ScheduleTimePreset,
  now: Date = new Date(),
): { start: string; end: string } => {
  const base = startOfToday(now);
  switch (preset) {
    case 'today':
      return { start: toDateKey(base), end: toDateKey(base) };
    case 'week':
      return { start: toDateKey(addDays(base, -3)), end: toDateKey(addDays(base, 3)) };
    case 'month':
      return { start: toDateKey(addDays(base, -15)), end: toDateKey(addDays(base, 15)) };
    case 'quarter':
    default:
      return { start: toDateKey(addMonths(base, -1)), end: toDateKey(addMonths(base, 1)) };
  }
};

/** 全部视图日程默认窗口：当前日期一个月前 ~ 当前日期所在自然周（周一至周日） */
export const getScheduleDefaultWindow = (
  now: Date = new Date(),
): { start: string; end: string } => {
  const base = startOfToday(now);
  const weekdayFromMonday = (base.getDay() + 6) % 7;
  return {
    start: toDateKey(addMonths(base, -1)),
    end: toDateKey(addDays(base, 6 - weekdayFromMonday)),
  };
};

/** 按 [start, end]（YYYY-MM-DD，闭区间）筛选日程，返回按开始时间倒序的结果 */
export const filterScheduleItemsByRange = (
  items: GlobalSearchItem[],
  start: string,
  end: string,
): GlobalSearchItem[] => items
  .filter(item => {
    const day = item.startAt?.slice(0, 10);
    return Boolean(day) && day >= start && day <= end;
  })
  .sort((left, right) => (right.startAt ?? '').localeCompare(left.startAt ?? ''));

interface ScheduleSearchSeed {
  id: number;
  title: string;
  organizer: string;
  /** 参与人，不含组织人 */
  participants: string[];
  /** 相对今天的天数偏移（负数=过去） */
  offsetDays: number;
  start: string;
  end: string;
}

// 日程：时间围绕「今天」生成，保证任意运行日期都能覆盖今天 / 本自然周 / 最近一个月 / 三个月外等区间
const scheduleSearchSeeds: ScheduleSearchSeed[] = [
  { id: 1, title: '项目周例会', organizer: MAIN_USER_NAME, participants: [getDemoPerson(9), getDemoPerson(16), getDemoPerson(2)], offsetDays: 0, start: '14:00', end: '15:30' },
  { id: 2, title: '智能办公系统迭代评审', organizer: getDemoPerson(3), participants: [MAIN_USER_NAME, getDemoPerson(4)], offsetDays: 0, start: '09:30', end: '10:00' },
  { id: 3, title: '门户体验优化评审', organizer: getDemoPerson(9), participants: [MAIN_USER_NAME, getDemoPerson(6)], offsetDays: 2, start: '10:00', end: '11:00' },
  { id: 4, title: '知识库质检复盘', organizer: getDemoPerson(16), participants: [getDemoPerson(2)], offsetDays: -1, start: '16:00', end: '17:00' },
  { id: 5, title: '预算口径对齐会', organizer: getDemoPerson(4), participants: [MAIN_USER_NAME, getDemoPerson(9)], offsetDays: -5, start: '14:00', end: '15:00' },
  { id: 6, title: '差旅制度宣讲', organizer: getDemoPerson(6), participants: [MAIN_USER_NAME], offsetDays: -12, start: '10:30', end: '11:30' },
  { id: 7, title: '客服知识库样本评审', organizer: getDemoPerson(2), participants: [getDemoPerson(16), getDemoPerson(5)], offsetDays: -20, start: '15:00', end: '16:00' },
  { id: 8, title: '三季度经营分析会', organizer: getDemoPerson(5), participants: [MAIN_USER_NAME], offsetDays: -35, start: '09:00', end: '10:00' },
  { id: 9, title: '年度计划评审', organizer: getDemoPerson(14), participants: [MAIN_USER_NAME, getDemoPerson(15)], offsetDays: 12, start: '13:30', end: '14:30' },
  { id: 10, title: '组织绩效沟通', organizer: getDemoPerson(15), participants: [MAIN_USER_NAME], offsetDays: -45, start: '11:00', end: '12:00' },
];

const buildScheduleSearchItem = (seed: ScheduleSearchSeed): GlobalSearchItem => {
  const dateKey = toDateKey(addDays(startOfToday(new Date()), seed.offsetDays));
  return {
    id: `calendar-${seed.id}`,
    category: 'calendar',
    title: seed.title,
    description: `${seed.start}-${seed.end} · 组织人：${seed.organizer} · 参与人 ${seed.participants.length} 人`,
    keywords: ['日程', '会议', seed.title, seed.organizer, ...seed.participants],
    organizer: seed.organizer,
    participants: seed.participants,
    startAt: `${dateKey}T${seed.start}`,
    endAt: `${dateKey}T${seed.end}`,
    target: { type: 'route', path: '/pc_client/calendar', entityId: seed.id },
  };
};

export const globalSearchItems: GlobalSearchItem[] = [
  ...peopleItems,
  {
    id: 'group-duty-20250521',
    category: 'groups',
    title: '20250521公司值班沟通群（86人）',
    description: '',
    keywords: ['值班', '公司', '沟通', '群聊', '保障', '86人'],
    target: { type: 'message', conversationId: 7, conversationName: '20250521公司值班沟通群', conversationKind: 'group' },
  },
  {
    id: 'group-project-platform',
    category: 'groups',
    title: '旅游度假平台项目群（24人）',
    description: '',
    keywords: ['项目', '旅游', '度假', '平台', '群聊', '24人'],
    target: { type: 'message', conversationName: '旅游度假平台项目群', conversationKind: 'group' },
  },
  {
    id: 'group-it',
    category: 'groups',
    title: '信息技术部大群（158人）',
    description: '',
    keywords: ['信息技术部', '技术', '部门', '群聊', '158人'],
    target: { type: 'message', conversationName: '信息技术部大群', conversationKind: 'group' },
  },
  {
    id: 'group-pmo',
    category: 'groups',
    title: 'IT-PMO 协作群（12人）',
    description: '',
    keywords: ['项目', '周报', 'pmo', '协作', '群聊', '12人'],
    target: { type: 'message', conversationName: 'IT-PMO 协作群', conversationKind: 'group' },
  },
  {
    id: 'chat-project-process',
    category: 'chat-records',
    title: '如意助手',
    description: '12 条相关消息',
    keywords: ['项目', '立项', '申请', '流程', '如意助手', '项目立项申请流程'],
    target: { type: 'message', conversationId: 1, conversationName: '如意助手', conversationKind: 'assistant', messageId: 3 },
  },
  {
    id: 'chat-project-form',
    category: 'chat-records',
    title: '如意助手',
    description: '8 条相关消息',
    keywords: ['项目', '立项', '表单', '预算', '负责人', '如意助手', '项目立项申请表单'],
    target: { type: 'message', conversationId: 1, conversationName: '如意助手', conversationKind: 'assistant', messageId: 4 },
  },
  {
    id: 'chat-operation-data',
    category: 'chat-records',
    title: '如意助手',
    description: '5 条相关消息',
    keywords: ['运营', '数据', '公司', '指标', '如意助手', '公司近期运营数据'],
    target: { type: 'message', conversationId: 1, conversationName: '如意助手', conversationKind: 'assistant', messageId: 5 },
  },
  {
    id: 'chat-project-status',
    category: 'chat-records',
    title: '项目管理',
    description: '6 条相关消息',
    keywords: ['项目', '进度', '智能办公', '管理', '项目管理', '智能办公系统项目进度'],
    target: { type: 'message', conversationId: 5, conversationName: '项目管理', conversationKind: 'assistant' },
  },
  // 日程条目见上方 scheduleSearchSeeds：组织人 / 参与人 / 起止时间随条目携带
  ...scheduleSearchSeeds.map(buildScheduleSearchItem),
  ...[
    ['doc-1', '03-人力资源手册', '人力资源', 1],
    ['doc-2', '上海吉祥航空股份有限公司奖励客运运输说明2024年3月版', '客运服务', 2],
    ['doc-3', '上海吉祥航空股份有限公司行李运输规定2024年3月版', '行李运输', 3],
    ['doc-4', '吉祥航空2026航空器引进工作方案', '战略文件', 4],
    ['doc-5', '上海吉祥航空股份有限公司旅客、行李国际运输总条件2024年7月版', '客运服务', 5],
  ].map(([id, title, description, entityId]) => ({
    id: String(id),
    category: 'documents' as const,
    title: String(title),
    description: String(description),
    keywords: ['文档', '知识库', '项目', String(title)],
    target: { type: 'route' as const, path: '/pc_client/ekb', entityId: Number(entityId) },
  })),
  // 待办：字段结构对齐「我的待办」页面列表行——待办标题 / 【单据类型】编号 由XX 创建于XX 当前节点：XX；
  // 描述格式复用 ProcessReferenceFilePicker 的既有约定；创建人统一走 getDemoPerson（people.ts），
  // 所属系统与待办状态（待处理/待阅/被退回/未读）入 keywords 支持检索
  ...[
    [1, '关于智能办公系统项目验收材料的会签申请', `【流程会签】 编号HP-2026-0116\u3000由${getDemoPerson(9)} 创建于2026-11-26 16:23:32\u3000当前节点：3.部门领导审批`, 'OA系统', '待处理'],
    [2, '关于旅游度假平台OA流程需求开发申请', `【OA流程开发需求申请】 编号XQ-2026-0127\u3000由${getDemoPerson(16)} 创建于2026-09-14 10:52:33\u3000当前节点：6.软件工程师执行`, 'OA系统', '待处理'],
    [3, `关于${getDemoPerson(2)}的休假申请`, `【休假申请】 编号QJ-2025-0094\u3000由${getDemoPerson(2)} 创建于2025-09-30 14:15:20\u3000当前节点：1、申请人提交`, 'OA系统', '待阅'],
    [4, 'EHR系统维护合同付款申请', `【审批付款单（合同系统生成）】 编号FK-2024-0395\u3000由${getDemoPerson(10)} 创建于2024-09-12 11:35:13\u3000当前节点：归档`, 'EHR', '待处理'],
    [5, '关于《员工差旅管理办法（R4）》修订版的学习会签流程', `【公文会签】 编号HP-2026-0312\u3000由${getDemoPerson(8)} 创建于2026-10-08 09:41:12\u3000当前节点：2.部门负责人会签`, 'OA系统', '被退回'],
    [6, '关于综合数据分析平台数据库巡检告警的处理工单', `【故障工单】 编号GD-2026-0108\u3000由${getDemoPerson(12)} 创建于2026-10-21 15:07:45\u3000当前节点：4.运维主管审批`, '运维管理平台', '未读'],
  ].map(([entityId, title, description, system, todoStatus]) => ({
    id: `todo-${entityId}`,
    category: 'todos' as const,
    title: String(title),
    description: String(description),
    keywords: ['待办', '事项', '任务', String(todoStatus), String(system), String(title)],
    target: { type: 'route' as const, path: '/pc_client/enterprise', entityId: Number(entityId) },
  })),
  // 流程条目见上方 processSearchSeeds：来源系统 / 流程类型 / 日期随条目携带
  ...processSearchSeeds.map(([
    entityId, title, description, system, flowType, occurredOn,
  ]) => ({
    id: `process-${entityId}`,
    category: 'processes' as const,
    title,
    description,
    keywords: ['流程', '审批', '申请', '项目', title],
    system,
    flowType,
    occurredOn,
    target: { type: 'route' as const, path: '/pc_client/process', entityId },
  })),
  // 业务系统名称与类别对齐 Business 页 systems 数据（categoryGroups：财务系统/人力系统/综合系统/运行系统/营销系统）
  ...[
    [1, 'BIP系统', '财务系统'],
    [4, '合同管理系统', '财务系统'],
    [6, '致远系统', '财务系统'],
    [19, '企业项目管理平台', '综合系统'],
    [24, '综合数据分析平台', '综合系统'],
    [31, '车辆管理系统', '综合系统'],
  ].map(([entityId, title, description]) => ({
    id: `business-${entityId}`,
    category: 'business-systems' as const,
    title: String(title),
    description: String(description),
    keywords: ['业务系统', String(title), String(description)],
    target: { type: 'route' as const, path: '/pc_client/business', entityId: Number(entityId) },
  })),
  {
    id: 'app-work-report',
    category: 'system-apps',
    anchor: 'common',
    title: '工作汇报',
    description: '常用功能',
    keywords: ['系统应用', '常用功能', '项目周报', '汇报', '查看', '编写', '发送'],
    target: { type: 'route', path: '/pc_client/work-report' },
  },
  {
    id: 'app-calendar',
    category: 'system-apps',
    anchor: 'common',
    title: '日历',
    description: '常用功能',
    keywords: ['系统应用', '常用功能', '会议', '日程', '会议室'],
    target: { type: 'route', path: '/pc_client/calendar' },
  },
  {
    id: 'app-work-portal',
    category: 'system-apps',
    anchor: 'common',
    title: '工作门户',
    description: '常用功能',
    keywords: ['系统应用', '常用功能', '门户', '待办', '审批', '工作事项'],
    target: { type: 'route', path: '/pc_client/enterprise' },
  },
  {
    id: 'app-knowledge',
    category: 'system-apps',
    anchor: 'common',
    title: '知识门户',
    description: '常用功能',
    keywords: ['系统应用', '常用功能', '知识', '文档', '检索', '阅读'],
    target: { type: 'route', path: '/pc_client/ekb' },
  },
  {
    id: 'agent-advisor',
    category: 'system-apps',
    anchor: 'agents',
    title: '如意参谋师',
    description: '智能体',
    keywords: ['系统应用', '智能体', '项目', '汇报', '参谋师', '个人汇报', '生成'],
    target: { type: 'route', path: '/pc_client/ruyi-zone/advisor' },
  },
  {
    id: 'agent-document',
    category: 'system-apps',
    anchor: 'agents',
    title: '如意公文创作',
    description: '智能体',
    keywords: ['系统应用', '智能体', '公文', '写作', '生成', '编辑'],
    target: { type: 'route', path: '/pc_client/ruyi-zone/document' },
  },
  {
    id: 'agent-knowledge',
    category: 'system-apps',
    anchor: 'agents',
    title: '企业知识专家',
    description: '智能体',
    keywords: ['系统应用', '智能体', '知识', '问答', '企业知识'],
    target: { type: 'route', path: '/pc_client/ruyi-zone' },
  },
  {
    id: 'agent-it',
    category: 'system-apps',
    anchor: 'agents',
    title: 'IT服务助手',
    description: '智能体',
    keywords: ['系统应用', '智能体', 'it', '服务', '问题', '咨询'],
    target: { type: 'route', path: '/pc_client/ruyi-zone' },
  },
];

/**
 * 各类别检索字段规则：
 * - title-description：只按标题与内容匹配（内容 = 描述里承载的结构化信息，如待办/流程的单据信息）；
 * - title-description-keywords：标题 + 内容 + keywords 标签均参与匹配。
 * 流程、待办不含单据关键词标签，靠内容字段支撑检索。
 */
const SEARCH_FIELD_RULES: Record<GlobalSearchCategory, 'title-description' | 'title-description-keywords'> = {
  people: 'title-description-keywords',
  groups: 'title-description-keywords',
  'chat-records': 'title-description-keywords',
  calendar: 'title-description-keywords',
  documents: 'title-description-keywords',
  todos: 'title-description',
  processes: 'title-description',
  'business-systems': 'title-description-keywords',
  'system-apps': 'title-description-keywords',
};

export const searchGlobalItems = (query: string): GlobalSearchItem[] => {
  const normalized = query.trim().toLocaleLowerCase();
  if (!normalized) return [];
  return globalSearchItems.filter(item => {
    const fields = SEARCH_FIELD_RULES[item.category] === 'title-description'
      ? [item.title, item.description]
      : [item.title, item.description, ...item.keywords];
    return fields
      .join(' ')
      .toLocaleLowerCase()
      .includes(normalized);
  });
};
