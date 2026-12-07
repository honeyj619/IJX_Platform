import { pushAppNotice } from './appNotices';
import { MAIN_USER_NAME } from './people';

/**
 * 业务系统数据层（唯一事实源）。
 * 消费方：客户端业务系统页（src/pages/Business.tsx）、管理后台业务系统配置页。
 * 种子数据沿用原 Business.tsx 的 66 条 mock，id 严格保持 1-66（全局搜索 entityId 依赖）。
 */

export type BusinessSystemCategory = 'finance' | 'hr' | 'office' | 'ops' | 'marketing';

/** 审批状态：none=后台新增无需审批；pending=客户端申请待审批；approved/rejected=审批结果 */
export type BusinessSystemApprovalStatus = 'none' | 'pending' | 'approved' | 'rejected';
/** 审批来源：admin=后台新增/编辑；client=客户端申请 */
export type BusinessSystemApprovalSource = 'admin' | 'client';
/** 后台录入/审批的操作人：记录当前登录管理员姓名，不使用通用「系统管理员」 */
export const BUSINESS_SYSTEM_ADMIN_NAME = MAIN_USER_NAME;

export type BusinessSystemRecord = {
  id: number;
  name: string;
  category: BusinessSystemCategory;
  /** 系统描述：后台管理字段，客户端卡片不展示 */
  description: string;
  /** 预设图标名（客户端 iconMap 键） */
  icon: string;
  /** 背景色 class */
  color: string;
  /** 上传图标（Data URL），优先于 icon */
  iconUrl?: string;
  url?: string;
  /** 发布日期 YYYY-MM-DD（后台管理字段） */
  publishDate: string;
  /** 更新人（后台管理字段） */
  updatedBy: string;
  updatedAt?: string;
  sort: number;
  approvalStatus: BusinessSystemApprovalStatus;
  approvalSource: BusinessSystemApprovalSource;
  applicant?: string;
  /** 提交时间 YYYY-MM-DD HH:mm */
  submittedAt?: string;
  approver?: string;
  approvedAt?: string;
  /** rejected 时必填 */
  rejectReason?: string;
};

/** 类别口径：与客户端分类锚点、后台类别下拉一致 */
export const BUSINESS_SYSTEM_CATEGORIES: Array<{ id: BusinessSystemCategory; name: string }> = [
  { id: 'finance', name: '财务系统' },
  { id: 'hr', name: '人力系统' },
  { id: 'office', name: '综合系统' },
  { id: 'ops', name: '运行系统' },
  { id: 'marketing', name: '营销系统' },
];

export const businessSystemCategoryName = (id: string): string =>
  BUSINESS_SYSTEM_CATEGORIES.find(cat => cat.id === id)?.name ?? id;

const STORAGE_KEY = 'ijx-business-systems-v1';
export const BUSINESS_SYSTEMS_EVENT = 'ijx-business-systems-change';

const canUseStorage = () => typeof window !== 'undefined' && Boolean(window.localStorage);

/** 当前时间：YYYY-MM-DD HH:mm（与 pcWorkbenchCards.nowText 同格式） */
const nowText = (): string => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** 今天：YYYY-MM-DD */
const todayText = (): string => nowText().slice(0, 10);

/**
 * 统一补审批字段（存量 storage 兜底）。
 * 只补缺失值，不覆盖已有审批结果；admin 来源缺人时回填管理员。
 * 历史版本把操作人写成通用「系统管理员」，读取时统一改写为当前管理员姓名。
 */
const legacyAdminName = (value?: string): string | undefined =>
  !value || value === '系统管理员' ? BUSINESS_SYSTEM_ADMIN_NAME : value;

const normalizeBusinessSystem = (system: BusinessSystemRecord): BusinessSystemRecord => {
  const source = system as BusinessSystemRecord & Partial<BusinessSystemApprovalFields>;
  const approvalSource: BusinessSystemApprovalSource = source.approvalSource === 'client' ? 'client' : 'admin';
  const approvalStatus: BusinessSystemApprovalStatus = source.approvalStatus ?? 'none';
  const isAdmin = approvalSource === 'admin';
  return {
    ...system,
    updatedBy: legacyAdminName(source.updatedBy),
    approvalSource,
    approvalStatus,
    applicant: isAdmin ? legacyAdminName(source.applicant) : source.applicant,
    submittedAt: source.submittedAt ?? (isAdmin ? nowText() : undefined),
    approver: legacyAdminName(source.approver),
    approvedAt: source.approvedAt ?? (isAdmin ? nowText() : undefined),
    rejectReason: source.rejectReason,
  };
};

type BusinessSystemApprovalFields = Pick<
  BusinessSystemRecord,
  'approvalStatus' | 'approvalSource' | 'applicant' | 'submittedAt' | 'approver' | 'approvedAt' | 'rejectReason'
>;

/** 发布日期按 id 序生成稳定 mock 值（YYYY-MM-DD），供后台「发布日期」列展示 */
const seedPublishDate = (id: number): string => {
  const year = 2023 + (id % 4);
  const month = String((id * 7) % 12 + 1).padStart(2, '0');
  const day = String((id * 11) % 28 + 1).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

type SeedSystem = Pick<BusinessSystemRecord, 'id' | 'name' | 'category' | 'description' | 'icon' | 'color'>;

const SEED_SYSTEMS: BusinessSystemRecord[] = ([
  { id: 1, name: 'BIP系统', category: 'finance', description: '财务综合管理平台', icon: 'dollar-sign', color: 'bg-amber-500' },
  { id: 2, name: '财翼融合智能平台FAI', category: 'finance', description: '财务智能分析与融合管理平台', icon: 'layers', color: 'bg-amber-500' },
  { id: 3, name: '费控商旅系统', category: 'finance', description: '费用控制与商旅管理系统', icon: 'dollar-sign', color: 'bg-orange-500' },
  { id: 4, name: '合同管理系统', category: 'finance', description: '合同台账、审批与履约管理', icon: 'file-check', color: 'bg-yellow-500' },
  { id: 5, name: '税务管理系统', category: 'finance', description: '税务申报与税务档案管理', icon: 'clipboard-list', color: 'bg-amber-600' },
  { id: 6, name: '致远系统', category: 'finance', description: '协同与财务流程管理', icon: 'check-circle', color: 'bg-orange-600' },
  { id: 7, name: 'NC系统', category: 'finance', description: '企业财务核算系统', icon: 'database', color: 'bg-yellow-600' },

  { id: 8, name: '人力资源E-HR系统', category: 'hr', description: '人力资源管理系统，支持员工信息管理、考勤、薪资等功能', icon: 'users', color: 'bg-blue-500' },
  { id: 9, name: 'ioffice', category: 'hr', description: '办公协同与人力业务入口', icon: 'briefcase', color: 'bg-indigo-500' },
  { id: 10, name: '梧桐云学堂', category: 'hr', description: '企业在线学习平台，提供丰富的课程资源', icon: 'graduation-cap', color: 'bg-violet-500' },
  { id: 11, name: '绩效系统', category: 'hr', description: '员工绩效考核管理系统', icon: 'award', color: 'bg-purple-500' },
  { id: 12, name: '绩效系统南京分公司', category: 'hr', description: '南京分公司绩效专项管理系统', icon: 'building', color: 'bg-pink-500' },
  { id: 13, name: '绩效系统航服子公司', category: 'hr', description: '航服子公司绩效专项管理系统', icon: 'plane', color: 'bg-rose-500' },
  { id: 14, name: '考评系统', category: 'hr', description: '员工考评管理系统', icon: 'clipboard-list', color: 'bg-violet-600' },
  { id: 15, name: '内推系统', category: 'hr', description: '内部推荐管理系统', icon: 'user-plus', color: 'bg-indigo-600' },
  { id: 16, name: '人力数字平台管理系统', category: 'hr', description: '人力资源数字化管理平台', icon: 'database', color: 'bg-blue-600' },

  { id: 17, name: 'OA', category: 'office', description: '办公自动化系统', icon: 'folder-open', color: 'bg-purple-500' },
  { id: 18, name: '吉祥知识平台', category: 'office', description: '企业知识沉淀与检索平台', icon: 'book-open', color: 'bg-violet-500' },
  { id: 19, name: '企业项目管理平台', category: 'office', description: '项目计划、进度和资源管理', icon: 'clipboard-list', color: 'bg-indigo-500' },
  { id: 20, name: '运维管理平台', category: 'office', description: 'IT运维工单和资源管理', icon: 'settings', color: 'bg-sky-500' },
  { id: 21, name: '公司数据门户', category: 'office', description: '公司经营数据统一入口', icon: 'database', color: 'bg-blue-500' },
  { id: 22, name: '公司BI平台', category: 'office', description: '经营分析与报表平台', icon: 'layers', color: 'bg-cyan-500' },
  { id: 23, name: '低代码平台', category: 'office', description: '低代码应用搭建平台', icon: 'file-check', color: 'bg-emerald-500' },
  { id: 24, name: '综合数据分析平台', category: 'office', description: '综合数据分析与主题报表', icon: 'layers', color: 'bg-teal-500' },
  { id: 25, name: '聚数搭数据分析平台', category: 'office', description: '数据分析和可视化平台', icon: 'database', color: 'bg-cyan-600' },
  { id: 26, name: '数据仓库管理系统', category: 'office', description: '数据仓库模型和任务管理', icon: 'database', color: 'bg-slate-600' },
  { id: 27, name: '荆棘数据治理平台', category: 'office', description: '数据治理、标准和质量管理', icon: 'network', color: 'bg-emerald-600' },
  { id: 28, name: '物流数据中台', category: 'office', description: '物流数据中台与指标服务', icon: 'network', color: 'bg-green-600' },
  { id: 29, name: 'CSA系统', category: 'office', description: '综合业务支撑系统', icon: 'users', color: 'bg-indigo-600' },
  { id: 30, name: '服装模具管理系统', category: 'office', description: '服装与模具资产管理', icon: 'briefcase', color: 'bg-pink-600' },
  { id: 31, name: '车辆管理系统', category: 'office', description: '车辆资产与调度管理', icon: 'settings', color: 'bg-gray-600' },

  { id: 32, name: 'SMS系统', category: 'ops', description: '短信服务管理系统', icon: 'message-square', color: 'bg-emerald-500' },
  { id: 33, name: '网上准备', category: 'ops', description: '网上准备工作管理系统', icon: 'check-circle', color: 'bg-teal-500' },
  { id: 34, name: '航班动态', category: 'ops', description: '航班实时动态查询系统', icon: 'plane-departure', color: 'bg-cyan-500' },
  { id: 35, name: '机务维修', category: 'ops', description: '机务维修管理系统', icon: 'wrench', color: 'bg-green-500' },
  { id: 36, name: '燃油监控系统', category: 'ops', description: '燃油消耗监控与管理系统', icon: 'fuel', color: 'bg-lime-500' },
  { id: 37, name: '维修手册系统', category: 'ops', description: '维修手册查阅与管理系统', icon: 'book-open', color: 'bg-emerald-600' },
  { id: 38, name: '法定自查', category: 'ops', description: '法定自查管理系统', icon: 'file-check', color: 'bg-teal-600' },
  { id: 39, name: '运行网', category: 'ops', description: '运行网络管理系统', icon: 'network', color: 'bg-green-600' },
  { id: 40, name: 'e吉祥管理后台', category: 'ops', description: '吉祥航空管理后台系统', icon: 'settings', color: 'bg-cyan-600' },
  { id: 41, name: '运行风控系统', category: 'ops', description: '运行风险控制管理系统', icon: 'shield', color: 'bg-emerald-700' },
  { id: 42, name: 'PLM系统', category: 'ops', description: '产品生命周期管理系统', icon: 'layers', color: 'bg-teal-700' },
  { id: 43, name: '航空安保管理系统', category: 'ops', description: '航空安全保卫管理系统', icon: 'shield-check', color: 'bg-green-700' },
  { id: 44, name: '航班正常性管理平台', category: 'ops', description: '航班正常性监控与分析', icon: 'plane-departure', color: 'bg-sky-600' },
  { id: 45, name: '应急管理平台', category: 'ops', description: '应急事件和预案管理平台', icon: 'shield', color: 'bg-red-500' },

  { id: 46, name: '营销服务后台管理系统', category: 'marketing', description: '营销服务后台统一管理', icon: 'layers', color: 'bg-pink-500' },
  { id: 47, name: '会员管理系统', category: 'marketing', description: '会员权益、积分和画像管理', icon: 'users', color: 'bg-rose-500' },
  { id: 48, name: '航空业务产品管理平台', category: 'marketing', description: '航空业务产品管理平台', icon: 'plane', color: 'bg-pink-600' },
  { id: 49, name: '非航业务产品管理系统', category: 'marketing', description: '非航产品配置和管理', icon: 'briefcase', color: 'bg-rose-600' },
  { id: 50, name: '精准营销', category: 'marketing', description: '客户分群和精准触达', icon: 'award', color: 'bg-pink-700' },
  { id: 51, name: '国内运价管理系统', category: 'marketing', description: '国内运价维护与管理', icon: 'dollar-sign', color: 'bg-rose-500' },
  { id: 52, name: '收入结算系统', category: 'marketing', description: '收入结算与核算系统', icon: 'dollar-sign', color: 'bg-pink-500' },
  { id: 53, name: '收益管理系统', category: 'marketing', description: '收益策略和舱位管理', icon: 'dollar-sign', color: 'bg-rose-600' },
  { id: 54, name: '吉祥报表系统', category: 'marketing', description: '营销业务报表系统', icon: 'layers', color: 'bg-pink-600' },
  { id: 55, name: '吉祥动态运行系统', category: 'marketing', description: '营销动态运行监控', icon: 'plane-departure', color: 'bg-rose-700' },
  { id: 56, name: '统一消息平台', category: 'marketing', description: '统一消息触达平台', icon: 'message-square', color: 'bg-pink-500' },
  { id: 57, name: '中文网站', category: 'marketing', description: '吉祥航空中文官网', icon: 'network', color: 'bg-rose-500' },
  { id: 58, name: '国际网站', category: 'marketing', description: '吉祥航空国际官网', icon: 'network', color: 'bg-pink-600' },
  { id: 59, name: '吉祥航空M网站', category: 'marketing', description: '移动端官网', icon: 'network', color: 'bg-rose-600' },
  { id: 60, name: '吉祥航空生活电商平台', category: 'marketing', description: '生活电商与商品服务平台', icon: 'briefcase', color: 'bg-pink-700' },
  { id: 61, name: '研发流水线', category: 'marketing', description: '研发流水线和交付管理', icon: 'settings', color: 'bg-rose-500' },
  { id: 62, name: '呼叫中心系统', category: 'marketing', description: '客服呼叫中心系统', icon: 'message-square', color: 'bg-pink-500' },
  { id: 63, name: '旅客服务系统', category: 'marketing', description: '旅客服务与关怀系统', icon: 'users', color: 'bg-rose-600' },
  { id: 64, name: '中转管理系统', category: 'marketing', description: '中转旅客与行李管理', icon: 'plane-departure', color: 'bg-pink-600' },
  { id: 65, name: '智慧贵宾室系统', category: 'marketing', description: '贵宾室运营和权益管理', icon: 'users', color: 'bg-rose-700' },
  { id: 66, name: '行李全流程跟踪系统', category: 'marketing', description: '行李全流程状态跟踪', icon: 'briefcase', color: 'bg-pink-700' },
] as SeedSystem[]).map((system, index) => normalizeBusinessSystem({
  ...system,
  url: '',
  publishDate: seedPublishDate(system.id),
  updatedBy: BUSINESS_SYSTEM_ADMIN_NAME,
  sort: index + 1,
  approvalStatus: 'none',
  approvalSource: 'admin',
}));

/** 读取业务系统目录（首次落种子） */
export const getBusinessSystems = (): BusinessSystemRecord[] => {
  if (!canUseStorage()) return SEED_SYSTEMS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const systems = (parsed as BusinessSystemRecord[]).map(normalizeBusinessSystem);
        return migrateSequentialIds(systems);
      }
    }
    const seeds = SEED_SYSTEMS;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeds));
    return seeds;
  } catch {
    return SEED_SYSTEMS;
  }
};

/** 编号统一规则：种子 1-66 固定，后续记录全表连续编号（历史 Date.now() 长数字 id 读取时重排） */
const SEED_ID_CEILING = 1000;

const migrateSequentialIds = (systems: BusinessSystemRecord[]): BusinessSystemRecord[] => {
  const hasLegacyId = systems.some(system => system.id > SEED_ID_CEILING);
  if (!hasLegacyId) return systems;
  let nextId = systems.reduce((max, system) => (system.id <= SEED_ID_CEILING ? Math.max(max, system.id) : max), SEED_SYSTEMS.length);
  const migrated = systems.map(system => (system.id > SEED_ID_CEILING ? { ...system, id: ++nextId } : system));
  if (canUseStorage()) {
    // 静默写回迁移结果（不派发事件，避免订阅方循环刷新）
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated)); } catch { /* 忽略写回失败 */ }
  }
  return migrated;
};

/** 取下一个连续编号 */
const nextSequentialId = (systems: BusinessSystemRecord[]): number =>
  systems.reduce((max, system) => Math.max(max, system.id), SEED_SYSTEMS.length) + 1;

const persist = (systems: BusinessSystemRecord[]) => {
  if (!canUseStorage()) return;
  // 写回前统一 normalize，避免外部写入的脏数据把审批字段写丢
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(systems.map(normalizeBusinessSystem)));
  window.dispatchEvent(new Event(BUSINESS_SYSTEMS_EVENT));
};

/** 订阅目录变化（自定义事件 + 跨标签 storage 事件） */
export const subscribeBusinessSystems = (listener: () => void): (() => void) => {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) listener();
  };
  window.addEventListener(BUSINESS_SYSTEMS_EVENT, listener);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(BUSINESS_SYSTEMS_EVENT, listener);
    window.removeEventListener('storage', onStorage);
  };
};

/** 客户端可见口径：后台登记（none）与审批通过（approved）均可见 */
export const isSystemVisible = (system: BusinessSystemRecord): boolean =>
  system.approvalStatus === 'none' || system.approvalStatus === 'approved';

export const BUSINESS_SYSTEM_APPROVAL_LABEL: Record<BusinessSystemApprovalStatus, string> = {
  none: '无需审批',
  pending: '待审批',
  approved: '已通过',
  rejected: '已驳回',
};

// ===== 客户端申请 =====

export type BusinessSystemRequestInput = {
  name: string;
  category: BusinessSystemCategory;
  iconUrl?: string;
  url: string;
};

/** 客户端提交业务系统申请：同名称 pending/approved 拒绝，rejected 引导走「重新提交」 */
export const submitBusinessSystemRequest = (
  input: BusinessSystemRequestInput,
  applicant: string,
): { ok: boolean; error?: string } => {
  const name = input.name.trim();
  if (!name) return { ok: false, error: '请填写系统名称' };
  if (!input.url.trim()) return { ok: false, error: '请填写系统访问地址' };
  const systems = getBusinessSystems();
  const sameName = systems.find(system => system.approvalSource === 'client' && system.name.trim() === name);
  if (sameName) {
    if (sameName.approvalStatus === 'pending') return { ok: false, error: '该系统正在审批中，请在「我的申请」中查看进度' };
    if (sameName.approvalStatus === 'approved' || sameName.approvalStatus === 'none') return { ok: false, error: '该系统已存在，请勿重复申请' };
    return { ok: false, error: '该系统曾被驳回，请在「我的申请」中重新提交' };
  }
  const time = nowText();
  const nextSort = systems.reduce((max, system) => Math.max(max, system.sort), 0) + 1;
  const record: BusinessSystemRecord = {
    id: nextSequentialId(systems),
    name,
    category: input.category,
    description: '',
    icon: 'folder-open',
    color: 'bg-slate-500',
    iconUrl: input.iconUrl,
    url: input.url.trim(),
    publishDate: '',
    updatedBy: applicant,
    sort: nextSort,
    approvalStatus: 'pending',
    approvalSource: 'client',
    applicant,
    submittedAt: time,
  };
  persist([...systems, record]);
  return { ok: true };
};

/** 客户端撤回待审批申请：仅 pending 可撤回，撤回即删除记录 */
export const withdrawBusinessSystemRequest = (id: number): void => {
  const target = getBusinessSystems().find(system => system.id === id && system.approvalStatus === 'pending');
  if (!target) return;
  persist(getBusinessSystems().filter(system => system.id !== id));
};

/** 客户端重新提交被驳回的申请：复用同 id，可携带修改后的内容（默认沿用原内容），清空审批留痕回到待审批 */
export const resubmitBusinessSystemRequest = (
  id: number,
  input?: BusinessSystemRequestInput,
): { ok: boolean; error?: string } => {
  const systems = getBusinessSystems();
  const target = systems.find(system => system.id === id && system.approvalStatus === 'rejected');
  if (!target) return { ok: false, error: '该申请不存在或已不在待提交状态' };
  const name = (input?.name ?? target.name).trim();
  const url = (input?.url ?? target.url ?? '').trim();
  if (!name) return { ok: false, error: '请填写系统名称' };
  if (!url) return { ok: false, error: '请填写系统访问地址' };
  // 同名校验（排除自身）：与其他在途/已上架申请冲突时阻止重提
  const sameName = systems.find(system => system.id !== id && system.approvalSource === 'client' && system.name.trim() === name);
  if (sameName) {
    if (sameName.approvalStatus === 'pending') return { ok: false, error: '该系统正在审批中，请在「我的申请」中查看进度' };
    if (sameName.approvalStatus === 'approved' || sameName.approvalStatus === 'none') return { ok: false, error: '该系统已存在，请勿重复申请' };
    return { ok: false, error: '该系统也存在待提交的申请，请更换名称后提交' };
  }
  const time = nowText();
  const next = systems.map(system => (system.id === id
    ? {
      ...system,
      name,
      category: input?.category ?? target.category,
      iconUrl: input?.iconUrl,
      url,
      approvalStatus: 'pending' as const,
      submittedAt: time,
      approver: undefined,
      approvedAt: undefined,
      rejectReason: undefined,
    }
    : system));
  persist(next);
  return { ok: true };
};

/** 申请人可见的申请记录：客户端来源、本人提交，按提交时间倒序 */
export const getMyBusinessSystemRequests = (applicant: string): BusinessSystemRecord[] => {
  return getBusinessSystems()
    .filter(system => system.approvalSource === 'client' && system.applicant === applicant)
    .sort((a, b) => (b.submittedAt ?? '').localeCompare(a.submittedAt ?? ''));
};

// ===== 后台管理 =====

export type BusinessSystemAdminInput = {
  name: string;
  category: BusinessSystemCategory;
  iconUrl?: string;
  url?: string;
  publishDate?: string;
  description?: string;
};

/** 后台新增：无需审批，直接上架 */
export const addBusinessSystem = (input: BusinessSystemAdminInput, operator = BUSINESS_SYSTEM_ADMIN_NAME): { ok: boolean; error?: string } => {
  const name = input.name.trim();
  if (!name) return { ok: false, error: '请填写系统名称' };
  const systems = getBusinessSystems();
  if (systems.some(system => system.name.trim() === name)) return { ok: false, error: '已存在同名系统' };
  const time = nowText();
  const record: BusinessSystemRecord = normalizeBusinessSystem({
    id: nextSequentialId(systems),
    name,
    category: input.category,
    description: input.description?.trim() ?? '',
    icon: 'folder-open',
    color: 'bg-slate-500',
    iconUrl: input.iconUrl,
    url: input.url?.trim() ?? '',
    publishDate: input.publishDate?.trim() || todayText(),
    updatedBy: operator,
    sort: systems.reduce((max, system) => Math.max(max, system.sort), 0) + 1,
    approvalStatus: 'none',
    approvalSource: 'admin',
  });
  persist([...systems, record]);
  return { ok: true };
};

/** 后台编辑：patch 式更新，保留审批留痕 */
export const updateBusinessSystem = (
  id: number,
  patch: Partial<Pick<BusinessSystemRecord, 'name' | 'category' | 'description' | 'icon' | 'color' | 'iconUrl' | 'url' | 'publishDate'>>,
  operator = BUSINESS_SYSTEM_ADMIN_NAME,
): void => {
  const time = nowText();
  const next = getBusinessSystems().map(system => (system.id === id
    ? { ...system, ...patch, updatedBy: operator, updatedAt: time }
    : system));
  persist(next);
};

export const deleteBusinessSystem = (id: number): void => {
  persist(getBusinessSystems().filter(system => system.id !== id));
};

/** 后台通过：pending → approved，回填发布日期与审批留痕，并向申请人推送一条 i吉祥 应用消息 */
export const approveBusinessSystem = (id: number, approver = BUSINESS_SYSTEM_ADMIN_NAME): void => {
  const time = nowText();
  const systems = getBusinessSystems();
  const target = systems.find(system => system.id === id && system.approvalStatus === 'pending');
  if (!target) return;
  const next = systems.map(system => (system.id === id && system.approvalStatus === 'pending'
    ? {
      ...system,
      approvalStatus: 'approved' as const,
      publishDate: system.publishDate || todayText(),
      approver,
      approvedAt: time,
      rejectReason: undefined,
    }
    : system));
  persist(next);
  pushAppNotice({
    text: `你申请的业务系统「${target.name}」已通过审批，已展示在「工作门户 - 业务系统」页面。`,
  });
};

/** 后台驳回：原因必填，为空直接不写盘；向申请人推送一条 i吉祥 应用消息 */
export const rejectBusinessSystem = (id: number, reason: string, approver = BUSINESS_SYSTEM_ADMIN_NAME): void => {
  const trimmed = reason.trim();
  if (!trimmed) return;
  const time = nowText();
  const next = getBusinessSystems().map(system => (system.id === id && system.approvalStatus === 'pending'
    ? {
      ...system,
      approvalStatus: 'rejected' as const,
      rejectReason: trimmed,
      approver,
      approvedAt: time,
    }
    : system));
  persist(next);
  const target = next.find(system => system.id === id);
  if (target && target.approvalSource === 'client') {
    pushAppNotice({
      text: `你申请的业务系统「${target.name}」未通过审批。驳回原因：${trimmed}。请在「业务系统 - 我的申请」中重新提交。`,
    });
  }
};

/** 后台排序：与相邻记录交换 sort 值（仅对已上架记录生效） */
export const moveBusinessSystem = (id: number, direction: 'up' | 'down'): void => {
  const systems = [...getBusinessSystems()];
  const listing = systems
    .filter(system => isSystemVisible(system))
    .sort((a, b) => a.sort - b.sort);
  const index = listing.findIndex(system => system.id === id);
  const swapIndex = direction === 'up' ? index - 1 : index + 1;
  if (index < 0 || swapIndex < 0 || swapIndex >= listing.length) return;
  const moving = listing[index];
  const neighbor = listing[swapIndex];
  const next = systems.map(system => {
    if (system.id === moving.id) return { ...system, sort: neighbor.sort };
    if (system.id === neighbor.id) return { ...system, sort: moving.sort };
    return system;
  });
  persist(next);
};
