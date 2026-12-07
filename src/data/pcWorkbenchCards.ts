import type { ContactSelection } from '../components/ContactPicker';
import { pushAppNotice } from './appNotices';
import { MAIN_USER_NAME } from './people';

/** 卡片图标（预设兜底） */
export type CardIconConfig = {
  /** 预设图标名（前端注册表内） */
  preset: string;
  /** 背景色 class */
  tone: string;
};

/** 审批状态：none=后台新增无需审批；pending=客户端申请待审批；approved/rejected=审批结果 */
export type CardApprovalStatus = 'none' | 'pending' | 'approved' | 'rejected';
/** 审批来源：admin=后台新增/编辑；client=客户端申请 */
export type CardApprovalSource = 'admin' | 'client';
/** 原型无后台登录身份，后台动作的操作人固定为该值 */
/** 后台录入/审批的操作人：记录当前登录管理员姓名，不使用通用「系统管理员」 */
export const PC_CARD_ADMIN_NAME = MAIN_USER_NAME;

/** 审批留痕字段（component 卡与 link 卡共用，统一判别联合） */
export type CardApprovalFields = {
  approvalStatus: CardApprovalStatus;
  approvalSource: CardApprovalSource;
  /** 申请/编辑人 */
  applicant?: string;
  /** 提交时间 YYYY-MM-DD HH:mm */
  submittedAt?: string;
  approver?: string;
  approvedAt?: string;
  /** rejected 时必填 */
  rejectReason?: string;
  /** 上架状态最后一次变更（启用/停用/通过上架），供申请人查看停用时间 */
  statusChangedAt?: string;
  statusChangedBy?: string;
};

/** 内置组件卡片：绑定唯一且不可修改的 componentKey，渲染复杂组件 */
export type ComponentCardConfig = CardApprovalFields & {
  kind: 'component';
  id: string;
  componentKey: string;
  title: string;
  description: string;
  /** 上传图标（Data URL），优先于模板默认图标 */
  iconUrl?: string;
  availability: 'all' | 'scoped';
  rangeTargets: ContactSelection[];
  /** 卡片主入口（标题/模板主操作），为空不提供 */
  entryUrl?: string;
  /** 右上角"更多"目标，为空隐藏更多按钮 */
  detailUrl?: string;
  /** 首次获得权限且无个人偏好的用户是否默认勾选 */
  defaultVisible: boolean;
  enabled: boolean;
  sort: number;
};

/** 应用入口卡片：不绑定模板，可创建多条，紧凑样式打开主地址 */
export type LinkCardConfig = CardApprovalFields & {
  kind: 'link';
  id: string;
  title: string;
  description: string;
  /** 上传图标（Data URL） */
  iconUrl?: string;
  availability: 'all' | 'scoped';
  rangeTargets: ContactSelection[];
  /** 主地址（必填） */
  entryUrl: string;
  /** 详情地址（可选，"更多"目标） */
  detailUrl?: string;
  defaultVisible: boolean;
  enabled: boolean;
  sort: number;
};

/** PC 工作台卡片配置（判别联合） */
export type PcWorkbenchCardConfig = ComponentCardConfig | LinkCardConfig;

/** 前端组件模板注册项（内置组件卡片绑定，后台只读引用） */
export type PcCardTemplate = {
  componentKey: string;
  name: string;
  description: string;
  defaultIcon: CardIconConfig;
  /** 支持的操作能力 */
  capabilities: Array<'entry' | 'detail' | 'edit-count' | 'create'>;
  /** 模板默认"更多"目标（后台未配置 detailUrl 时兜底） */
  defaultDetailUrl?: string;
};

/** 已注册卡片模板（与个人门户七卡对应；一个模板仅允许一个组件卡片实例） */
export const PC_CARD_TEMPLATES: PcCardTemplate[] = [
  { componentKey: 'stats', name: '数据概览', description: '流程审批、待办、事项进度等数据指标汇总', defaultIcon: { preset: 'trending-up', tone: 'bg-pink-600' }, capabilities: ['entry'] },
  { componentKey: 'documents', name: '今日未读文档', description: '最新未读公文与通知列表', defaultIcon: { preset: 'file-text', tone: 'bg-purple-500' }, capabilities: ['detail', 'edit-count'], defaultDetailUrl: '/pc_client/business' },
  { componentKey: 'calendar', name: '周历', description: '本周日程与会议安排', defaultIcon: { preset: 'calendar', tone: 'bg-pink-700' }, capabilities: ['detail', 'create'], defaultDetailUrl: '/pc_client/calendar' },
  { componentKey: 'systems', name: '常用系统', description: '按使用频率排序的业务系统入口', defaultIcon: { preset: 'layout', tone: 'bg-amber-500' }, capabilities: ['entry'] },
  { componentKey: 'officeApps', name: '常用功能', description: '高频办公功能快捷入口', defaultIcon: { preset: 'clipboard-list', tone: 'bg-indigo-500' }, capabilities: ['entry'] },
  { componentKey: 'duty', name: '今日值班', description: '当日值班岗位与人员', defaultIcon: { preset: 'bell', tone: 'bg-teal-500' }, capabilities: ['detail'] },
  { componentKey: 'courses', name: '临期课程', description: '即将到期的必修课程提醒', defaultIcon: { preset: 'file-text', tone: 'bg-rose-500' }, capabilities: ['detail', 'edit-count'] },
];

const STORAGE_KEY = 'ijx-pc-workbench-cards-v2';
const LEGACY_KEY_V1 = 'ijx-pc-workbench-cards-v1';
export const PC_CARDS_EVENT = 'ijx-pc-workbench-cards-change';

const canUseStorage = () => typeof window !== 'undefined' && Boolean(window.localStorage);

/** 当前时间：YYYY-MM-DD HH:mm（原型统一格式；后台编辑留痕复用同一格式） */
export const nowText = (): string => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** 后台登记卡片的审批默认值：无需审批、操作人为管理员 */
export const adminApproval = (time = nowText()): CardApprovalFields => ({
  approvalStatus: 'none',
  approvalSource: 'admin',
  applicant: PC_CARD_ADMIN_NAME,
  submittedAt: time,
  approver: PC_CARD_ADMIN_NAME,
  approvedAt: time,
  statusChangedAt: time,
  statusChangedBy: PC_CARD_ADMIN_NAME,
});

/**
 * 统一补审批字段（存量 v2 与异常 storage 的兜底）。
 * 只补缺失值，不覆盖已有审批结果；admin 来源缺人时回填管理员。
 */
export const normalizeCard = (card: PcWorkbenchCardConfig): PcWorkbenchCardConfig => {
  const source = card as PcWorkbenchCardConfig & Partial<CardApprovalFields>;
  const approvalSource: CardApprovalSource = source.approvalSource === 'client' ? 'client' : 'admin';
  const approvalStatus: CardApprovalStatus = source.approvalStatus ?? 'none';
  const isAdmin = approvalSource === 'admin';
  // 历史版本把操作人写成通用「系统管理员」，读取时统一改写为当前管理员姓名
  const legacyAdminName = (value?: string): string | undefined =>
    !value || value === '系统管理员' ? PC_CARD_ADMIN_NAME : value;
  const normalized = {
    ...card,
    approvalSource,
    approvalStatus,
    applicant: isAdmin ? legacyAdminName(source.applicant) : source.applicant,
    submittedAt: source.submittedAt ?? (isAdmin ? nowText() : undefined),
    approver: legacyAdminName(source.approver),
    approvedAt: source.approvedAt ?? (isAdmin ? nowText() : undefined),
    rejectReason: source.rejectReason,
    statusChangedAt: source.statusChangedAt,
    statusChangedBy: legacyAdminName(source.statusChangedBy),
  };
  return normalized as PcWorkbenchCardConfig;
};

/** 初始卡片目录：七个内置组件卡片（v2 结构，后台登记 → 无需审批） */
const seedCards = (): PcWorkbenchCardConfig[] => {
  const base = [
    { kind: 'component' as const, id: 'pc-card-stats', componentKey: 'stats', title: '数据概览', description: '流程审批、待办、事项进度等数据指标汇总', iconUrl: '', availability: 'all' as const, rangeTargets: [], entryUrl: '', detailUrl: '', defaultVisible: true, enabled: true, sort: 1 },
    { kind: 'component' as const, id: 'pc-card-documents', componentKey: 'documents', title: '今日未读文档', description: '最新未读公文与通知列表', iconUrl: '', availability: 'all' as const, rangeTargets: [], entryUrl: '', detailUrl: '', defaultVisible: true, enabled: true, sort: 2 },
    { kind: 'component' as const, id: 'pc-card-calendar', componentKey: 'calendar', title: '周历', description: '本周日程与会议安排', iconUrl: '', availability: 'all' as const, rangeTargets: [], entryUrl: '', detailUrl: '', defaultVisible: true, enabled: true, sort: 3 },
    { kind: 'component' as const, id: 'pc-card-systems', componentKey: 'systems', title: '常用系统', description: '按使用频率排序的业务系统入口', iconUrl: '', availability: 'all' as const, rangeTargets: [], entryUrl: '', detailUrl: '', defaultVisible: true, enabled: true, sort: 4 },
    { kind: 'component' as const, id: 'pc-card-office-apps', componentKey: 'officeApps', title: '常用功能', description: '高频办公功能快捷入口', iconUrl: '', availability: 'all' as const, rangeTargets: [], entryUrl: '', detailUrl: '', defaultVisible: true, enabled: true, sort: 5 },
    { kind: 'component' as const, id: 'pc-card-duty', componentKey: 'duty', title: '今日值班', description: '当日值班岗位与人员', iconUrl: '', availability: 'all' as const, rangeTargets: [], entryUrl: '', detailUrl: '', defaultVisible: true, enabled: true, sort: 6 },
    { kind: 'component' as const, id: 'pc-card-courses', componentKey: 'courses', title: '临期课程', description: '即将到期的必修课程提醒', iconUrl: '', availability: 'all' as const, rangeTargets: [], entryUrl: '', detailUrl: '', defaultVisible: true, enabled: true, sort: 7 },
  ];
  return base.map(card => normalizeCard(card as PcWorkbenchCardConfig));
};

/** v1 → v2 迁移：componentKey 记录转 component 卡；blob: 图标回退清空；category/openMode/groupId 丢弃 */
const migrateV1 = (raw: string): PcWorkbenchCardConfig[] | null => {
  try {
    const legacy = JSON.parse(raw);
    if (!Array.isArray(legacy)) return null;
    return legacy
      .filter((entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry.componentKey === 'string')
      .map((entry, index) => {
        const iconUrl = typeof entry.iconUrl === 'string' && entry.iconUrl.startsWith('data:') ? entry.iconUrl : '';
        return {
          ...adminApproval(),
          kind: 'component' as const,
          id: typeof entry.id === 'string' ? entry.id : `pc-card-migrated-${index}`,
          componentKey: entry.componentKey as string,
          title: typeof entry.title === 'string' && entry.title ? entry.title : (entry.componentKey as string),
          description: typeof entry.description === 'string' ? entry.description : '',
          iconUrl,
          availability: entry.availability === 'scoped' ? 'scoped' as const : 'all' as const,
          rangeTargets: Array.isArray(entry.rangeTargets) ? (entry.rangeTargets as ContactSelection[]) : [],
          entryUrl: typeof entry.entryUrl === 'string' ? entry.entryUrl : undefined,
          detailUrl: typeof entry.detailUrl === 'string' ? entry.detailUrl : undefined,
          defaultVisible: entry.defaultVisible !== false,
          enabled: entry.enabled !== false,
          sort: typeof entry.sort === 'number' ? entry.sort : index + 1,
        };
      });
  } catch {
    return null;
  }
};

/** 读取卡片目录（v2；自动迁移 v1；首次落种子） */
export const getPcCards = (): PcWorkbenchCardConfig[] => {
  if (!canUseStorage()) return seedCards();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return (parsed as PcWorkbenchCardConfig[]).map(normalizeCard);
    }
    const legacyRaw = window.localStorage.getItem(LEGACY_KEY_V1);
    if (legacyRaw) {
      const migrated = migrateV1(legacyRaw);
      if (migrated && migrated.length > 0) {
        // 与种子合并：v1 只配置过部分卡时，缺失的内置模板补种，避免组件卡丢失
        const existingKeys = new Set(migrated.filter(card => card.kind === 'component').map(card => card.componentKey));
        const missingSeeds = seedCards().filter(card => card.kind === 'component' && !existingKeys.has(card.componentKey));
        const merged = [...migrated, ...missingSeeds];
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
        return merged;
      }
    }
    const seeds = seedCards();
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeds));
    return seeds;
  } catch {
    return seedCards();
  }
};

const persist = (cards: PcWorkbenchCardConfig[]) => {
  if (!canUseStorage()) return;
  // 写回前统一 normalize，避免外部写入的脏数据把审批字段写丢
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cards.map(normalizeCard)));
  window.dispatchEvent(new Event(PC_CARDS_EVENT));
};

/** 订阅目录变化（自定义事件 + 跨标签 storage 事件） */
export const subscribePcCards = (listener: () => void): (() => void) => {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) listener();
  };
  window.addEventListener(PC_CARDS_EVENT, listener);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(PC_CARDS_EVENT, listener);
    window.removeEventListener('storage', onStorage);
  };
};

export const upsertPcCards = (cards: PcWorkbenchCardConfig[]) => {
  const current = getPcCards();
  const incomingIds = new Set(cards.map(card => card.id));
  persist([...cards, ...current.filter(card => !incomingIds.has(card.id))]);
};

export const updatePcCard = (id: string, patch: Partial<ComponentCardConfig> | Partial<LinkCardConfig>): PcWorkbenchCardConfig[] => {
  const next = getPcCards().map(card => {
    if (card.id !== id) return card;
    if (card.kind === 'component') return { ...card, ...(patch as Partial<ComponentCardConfig>) } satisfies ComponentCardConfig;
    return { ...card, ...(patch as Partial<LinkCardConfig>) } satisfies LinkCardConfig;
  });
  persist(next);
  return next;
};

export const deletePcCard = (id: string): PcWorkbenchCardConfig[] => {
  const next = getPcCards().filter(card => card.id !== id);
  persist(next);
  return next;
};

// ===== 申请审批 =====

export type CardListingState = 'listed' | 'disabled' | 'unlisted';

export const CARD_LISTING_LABEL: Record<CardListingState, string> = {
  listed: '已上架',
  disabled: '已停用',
  unlisted: '未上架',
};

export const CARD_APPROVAL_LABEL: Record<CardApprovalStatus, string> = {
  none: '无需审批',
  pending: '待审批',
  approved: '已通过',
  rejected: '已驳回',
};

/** 上架状态由 approvalStatus × enabled 派生，不单独存字段 */
export const getCardListingState = (card: PcWorkbenchCardConfig): CardListingState => {
  if (card.approvalStatus === 'pending' || card.approvalStatus === 'rejected') return 'unlisted';
  return card.enabled ? 'listed' : 'disabled';
};

/** 客户端「我的申请」面向申请人的四态投影 */
export type MyCardRequestState = 'pending' | 'approved' | 'disabled' | 'rejected';

export const getMyRequestState = (card: PcWorkbenchCardConfig): MyCardRequestState => {
  if (card.approvalStatus === 'rejected') return 'rejected';
  if (card.approvalStatus === 'pending') return 'pending';
  if (card.approvalStatus === 'approved') return card.enabled ? 'approved' : 'disabled';
  return 'approved';
};

export type CardRequestInput = {
  title: string;
  description: string;
  iconUrl?: string;
  entryUrl: string;
  detailUrl?: string;
};

/** 客户端提交卡片申请：同标题 pending/approved 拒绝，rejected 引导走「重新提交」 */
export const submitCardRequest = (input: CardRequestInput, applicant: string): { ok: boolean; error?: string; id?: string } => {
  const title = input.title.trim();
  if (!title) return { ok: false, error: '请填写卡片标题' };
  const cards = getPcCards();
  const sameTitle = cards.find(card => card.kind === 'link'
    && card.approvalSource === 'client'
    && card.title.trim() === title);
  if (sameTitle) {
    if (sameTitle.approvalStatus === 'pending') return { ok: false, error: '该卡片正在审批中，请在“我的申请”中查看进度' };
    if (sameTitle.approvalStatus === 'approved') return { ok: false, error: '该卡片已存在，请在“添加卡片”中查找' };
    return { ok: false, error: '该卡片曾被驳回，请在“我的申请”中重新提交' };
  }
  const time = nowText();
  const nextSort = cards.reduce((max, card) => Math.max(max, card.sort), 0) + 1;
  const card: PcWorkbenchCardConfig = {
    kind: 'link',
    id: `pc-card-req-${Date.now().toString(36)}`,
    title,
    description: input.description.trim(),
    iconUrl: input.iconUrl ?? '',
    availability: 'all',
    rangeTargets: [],
    entryUrl: input.entryUrl.trim(),
    detailUrl: input.detailUrl?.trim() ?? '',
    // 上架即展示：审批通过与后台上架都不再走「默认隐藏 + 用户手动添加」
    defaultVisible: true,
    enabled: false,
    sort: nextSort,
    approvalStatus: 'pending',
    approvalSource: 'client',
    applicant,
    submittedAt: time,
    approver: undefined,
    approvedAt: undefined,
    rejectReason: undefined,
    statusChangedAt: undefined,
    statusChangedBy: undefined,
  };
  persist([...cards, card]);
  return { ok: true, id: card.id };
};

/** 后台通过：直接上架并展示在个人门户，并向申请人推送一条「i吉祥」应用消息 */
export const approvePcCard = (id: string, approver = PC_CARD_ADMIN_NAME): void => {
  const time = nowText();
  const cards = getPcCards();
  const target = cards.find(card => card.id === id && card.approvalStatus === 'pending');
  if (!target) return;
  const next = cards.map(card => {
    if (card.id !== id || card.approvalStatus !== 'pending') return card;
    const sort = cards.reduce((max, item) => Math.max(max, item.sort), 0) + 1;
    return {
      ...card,
      approvalStatus: 'approved' as const,
      enabled: true,
      defaultVisible: true,
      sort,
      approver,
      approvedAt: time,
      statusChangedAt: time,
      statusChangedBy: approver,
      rejectReason: undefined,
    };
  });
  persist(next);
  // 状态更新之外再给申请人一条应用消息（文案含卡片名与后续操作指引）
  pushAppNotice({
    text: `你申请的卡片「${target.title}」已通过审批，已直接展示在个人门户；如需调整位置或隐藏，可在「编辑布局」中操作。`,
  });
};

/** 后台驳回：原因必填，为空直接不写盘 */
export const rejectPcCard = (id: string, reason: string, approver = PC_CARD_ADMIN_NAME): void => {
  const trimmed = reason.trim();
  if (!trimmed) return;
  const time = nowText();
  const next = getPcCards().map(card => (card.id === id && card.approvalStatus === 'pending'
    ? {
      ...card,
      approvalStatus: 'rejected' as const,
      enabled: false,
      rejectReason: trimmed,
      approver,
      approvedAt: time,
    }
    : card));
  persist(next);
  const target = next.find(card => card.id === id);
  if (target && target.approvalSource === 'client') {
    pushAppNotice({
      text: `你申请的卡片「${target.title}」未通过审批。驳回原因：${trimmed}。可修改后在「编辑布局 → 卡片申请」中重新提交。`,
    });
  }
};

/** 客户端重新提交被驳回的申请：复用同 id，清空审批留痕 */
export const resubmitPcCard = (id: string): void => {
  const time = nowText();
  const next = getPcCards().map(card => (card.id === id && card.approvalStatus === 'rejected'
    ? {
      ...card,
      approvalStatus: 'pending' as const,
      enabled: false,
      defaultVisible: true,
      submittedAt: time,
      approver: undefined,
      approvedAt: undefined,
      rejectReason: undefined,
      statusChangedAt: undefined,
      statusChangedBy: undefined,
    }
    : card));
  persist(next);
};

/** 后台停用/启用：只动上架状态，不写原因、不改审批结论 */
export const setPcCardEnabled = (id: string, enabled: boolean, operator = PC_CARD_ADMIN_NAME): void => {
  const time = nowText();
  const cards = getPcCards();
  const before = cards.find(card => card.id === id);
  const next = cards.map(card => (card.id === id
    && (card.approvalStatus === 'none' || card.approvalStatus === 'approved')
    ? { ...card, enabled, statusChangedAt: time, statusChangedBy: operator }
    : card));
  persist(next);
  // 停用后卡片会立即从门户移除，需要返回申请人一条状态通知（重复点停用不重复推送）
  if (before && !enabled && before.enabled && before.approvalSource === 'client') {
    pushAppNotice({
      text: `你申请的卡片「${before.title}」已停用，已从个人门户移除。如需恢复，请联系管理员。`,
    });
  }
};

/** 申请人可见的申请记录：客户端来源、本人提交，按提交时间倒序 */
export const getMyCardRequests = (applicant: string): Array<LinkCardConfig & CardApprovalFields> => {
  return getPcCards()
    .filter((card): card is LinkCardConfig => card.kind === 'link'
      && card.approvalSource === 'client'
      && card.applicant === applicant)
    .sort((a, b) => (b.submittedAt ?? '').localeCompare(a.submittedAt ?? ''));
};

// ===== 权限引擎 =====

/** 用户身份上下文（由调用方从通讯录/用户组解析） */
export type UserAccessContext = {
  /** 稳定人员 ID（通讯录 person id） */
  personId: string;
  /** 姓名 */
  name: string;
  /** 当前部门全名（如"信息管理部 / 管理支撑产品处"）及其上级路径片段 */
  departmentPaths: string[];
  /** 用户组数据（含手动组与同步组） */
  userGroups: Array<{ id: string; name: string; members: Array<{ userId?: string; name: string; department?: string; kind?: 'person' | 'department' }> }>;
};

/** 判断用户组是否包含该用户（展开成员与部门） */
const userInGroup = (context: UserAccessContext, group: { members: Array<{ userId?: string; name: string; department?: string; kind?: 'person' | 'department' }> }): boolean => {
  return group.members.some(member => {
    if (member.kind === 'department') {
      return Boolean(member.name) && context.departmentPaths.some(path => path.includes(member.name) || member.name.includes(path));
    }
    if (member.userId) return member.userId === context.personId;
    return member.name === context.name;
  });
};

/** 范围目标是否授权该用户（运行时；失效目标不授权） */
const targetGrantsAccess = (context: UserAccessContext, target: ContactSelection): boolean => {
  if (target.kind === 'person') {
    // ContactSelection id 形如 person:{contactId}
    const contactId = target.id.replace(/^person:/, '');
    return contactId === context.personId || target.name === context.name;
  }
  if (target.kind === 'department') {
    return context.departmentPaths.some(path => path.includes(target.name) || target.name.includes(path));
  }
  if (target.kind === 'user-group') {
    const groupId = target.id.replace(/^group:/, '');
    const group = context.userGroups.find(entry => entry.id === groupId);
    return group ? userInGroup(context, group) : false;
  }
  return false;
};

/** 当前用户是否可访问卡片（all 直通；scoped 需至少一个有效目标授权） */
export const canUserAccessCard = (card: PcWorkbenchCardConfig, context: UserAccessContext): boolean => {
  if (card.availability === 'all') return true;
  return card.rangeTargets.some(target => targetGrantsAccess(context, target));
};

/** 模板查找（component 卡片） */
export const findTemplate = (componentKey: string) => PC_CARD_TEMPLATES.find(template => template.componentKey === componentKey);
