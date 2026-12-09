import { pushAppNotice } from './appNotices';
import { getDemoPerson, MAIN_USER_NAME } from './people';

/**
 * 工作门户-常用功能「没有我想要的入口」申请数据层（唯一事实源）。
 * 对齐生产系统「业务系统管理 - 特定模块配置」模型：
 * - 后台可直增目录（免审批直接上架）与编辑/删除；
 * - 客户端申请进入待审批队列，由后台通过/驳回；
 * - 通过（含后台直增）的入口进入客户端「常用功能」可选功能列表。
 * 消费方：客户端个人门户（src/pages/Personal_Enterprise.tsx）、后台特定模块配置页（src/components/admin/SpecificModuleAdmin.tsx）。
 */

/** 所属模块口径：与生产「添加特定模块」表单一致（首页三类模块） */
export type FeatureEntryModule = '首页-快捷入口模块' | '首页-常用业务系统模块' | '首页-数据看板';
export type FeatureEntryApprovalStatus = 'none' | 'pending' | 'approved' | 'rejected';
/** 审批来源：admin=后台新增/编辑；client=客户端申请 */
export type FeatureEntryApprovalSource = 'admin' | 'client';

/** 后台录入/审批的操作人：记录当前登录管理员姓名，不使用通用「系统管理员」 */
export const FEATURE_ENTRY_ADMIN_NAME = MAIN_USER_NAME;

export const FEATURE_ENTRY_MODULES: FeatureEntryModule[] = ['首页-快捷入口模块', '首页-常用业务系统模块', '首页-数据看板'];

export const FEATURE_ENTRY_STATUS_LABEL: Record<FeatureEntryApprovalStatus, string> = {
  none: '无需审批',
  pending: '待审批',
  approved: '已通过',
  rejected: '已驳回',
};

export type FeatureEntryRequestRecord = {
  id: string;
  /** 稳定序号（创建时递增，供后台「编号」列展示，不随筛选/删除重排） */
  seq: number;
  name: string;
  module: FeatureEntryModule;
  /** 入口地址：站内 /... 路径或合法 http/https 地址 */
  address: string;
  /** 上传图标（Data URL），生产口径非必填，建议尺寸 40px*40px */
  iconUrl?: string;
  description: string;
  /** 排序值（数字，越小越靠前） */
  sort: number;
  approvalStatus: FeatureEntryApprovalStatus;
  approvalSource: FeatureEntryApprovalSource;
  /** 客户端申请人 */
  applicant?: string;
  /** 客户端提交时间 YYYY-MM-DD HH:mm */
  submittedAt?: string;
  /** 后台登记发布日期 YYYY-MM-DD（客户端申请通过时回填） */
  publishDate?: string;
  /** 更新人（后台编辑或客户端申请人） */
  updatedBy: string;
  updatedAt?: string;
  approver?: string;
  approvedAt?: string;
  /** rejected 时必填 */
  rejectReason?: string;
};

const STORAGE_KEY = 'ijx-feature-entry-requests-v3';
export const FEATURE_ENTRY_REQUESTS_EVENT = 'ijx-feature-entry-requests-change';

const canUseStorage = () => typeof window !== 'undefined' && Boolean(window.localStorage);

/** 当前时间：YYYY-MM-DD HH:mm（与 pcWorkbenchCards.nowText 同格式） */
const nowText = (): string => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** 今天：YYYY-MM-DD */
const todayText = (): string => nowText().slice(0, 10);

/** 统一补默认值（存量 storage / 异常数据兜底），不覆盖已有审批结论 */
const normalizeRecord = (record: FeatureEntryRequestRecord): FeatureEntryRequestRecord => {
  const source = record as FeatureEntryRequestRecord & Partial<FeatureEntryRequestRecord>;
  const approvalSource: FeatureEntryApprovalSource = source.approvalSource === 'admin' ? 'admin' : 'client';
  const approvalStatus: FeatureEntryApprovalStatus = source.approvalStatus ?? 'pending';
  return {
    ...record,
    module: FEATURE_ENTRY_MODULES.includes(source.module) ? source.module : '首页-快捷入口模块',
    address: source.address ?? '',
    description: source.description ?? '',
    sort: Number.isFinite(source.sort) ? Number(source.sort) : 99,
    seq: Number.isFinite(source.seq) ? Number(source.seq) : 0,
    approvalSource,
    approvalStatus,
    updatedBy: source.updatedBy ?? (approvalSource === 'admin' ? FEATURE_ENTRY_ADMIN_NAME : source.applicant ?? ''),
    publishDate: source.publishDate,
  };
};

/** 首次展示种子：一条客户端待审批（审批形态）+ 一条后台直增已上架（后台录入形态），演示两种记录形态 */
const seedRecords = (): FeatureEntryRequestRecord[] => [
  normalizeRecord({
    id: 'feature-req-seed-1',
    seq: 1,
    name: 'SMS上报',
    module: '首页-快捷入口模块',
    address: '/pc_client/process',
    description: '快捷入口申请：短信上报工具入口，聚合短信发送记录与状态查询。',
    sort: 1,
    approvalStatus: 'pending',
    approvalSource: 'client',
    applicant: getDemoPerson(3),
    submittedAt: '2026-12-08 10:24',
    updatedBy: getDemoPerson(3),
  }),
  normalizeRecord({
    id: 'feature-req-seed-2',
    seq: 2,
    name: '财务数据经营指标(FDS)',
    module: '首页-数据看板',
    address: '/pc_client/enterprise',
    description: '财务经营指标看板，汇总收入、成本与利润完成情况。',
    sort: 2,
    approvalStatus: 'none',
    approvalSource: 'admin',
    publishDate: '2026-06-09',
    updatedBy: MAIN_USER_NAME,
    updatedAt: '2026-06-09 16:54',
  }),
];

const readRecords = (): FeatureEntryRequestRecord[] => {
  if (!canUseStorage()) return seedRecords();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return (parsed as FeatureEntryRequestRecord[]).map(normalizeRecord);
      }
    }
    // 首次进入（无存量数据）：落两条种子，静默写回（不派发事件，避免订阅方循环刷新）
    const seeds = seedRecords();
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeds));
    return seeds;
  } catch {
    return seedRecords();
  }
};

const persist = (records: FeatureEntryRequestRecord[]) => {
  if (!canUseStorage()) return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records.map(normalizeRecord)));
  window.dispatchEvent(new Event(FEATURE_ENTRY_REQUESTS_EVENT));
};

/** 订阅记录变化（自定义事件 + 跨标签 storage 事件） */
export const subscribeFeatureEntryRequests = (listener: () => void): (() => void) => {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) listener();
  };
  window.addEventListener(FEATURE_ENTRY_REQUESTS_EVENT, listener);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(FEATURE_ENTRY_REQUESTS_EVENT, listener);
    window.removeEventListener('storage', onStorage);
  };
};

/** 下一个稳定序号（编号列，创建时递增） */
const nextSeq = (records: FeatureEntryRequestRecord[]): number =>
  records.reduce((max, record) => Math.max(max, record.seq), 0) + 1;

export type FeatureEntryInput = {
  name: string;
  module: FeatureEntryModule;
  address: string;
  iconUrl?: string;
  description: string;
  sort: number;
};

/** 同名校验口径：pending/approved/none 拒绝并提示去向，rejected 引导重新提交 */
const sameNameConflict = (records: FeatureEntryRequestRecord[], name: string, excludeId?: string): string | undefined => {
  const sameName = records.find(record => record.id !== excludeId && record.name.trim() === name);
  if (!sameName) return undefined;
  if (sameName.approvalStatus === 'pending') return '该功能入口正在审批中，请在「我的申请」中查看进度';
  if (sameName.approvalStatus === 'approved' || sameName.approvalStatus === 'none') return '该功能入口已存在，请勿重复申请';
  return '该功能入口曾被驳回，请在「我的申请」中重新提交';
};

const validateInput = (input: FeatureEntryInput): string | undefined => {
  if (!input.name.trim()) return '请填写功能入口名称';
  if (!input.address.trim()) return '请填写入口地址';
  if (!Number.isInteger(input.sort) || input.sort < 0) return '排序必须是不小于 0 的整数';
  return undefined;
};

/** 客户端提交功能入口申请 */
export const submitFeatureEntryRequest = (
  input: FeatureEntryInput,
  applicant: string,
): { ok: boolean; error?: string } => {
  const invalid = validateInput(input);
  if (invalid) return { ok: false, error: invalid };
  const name = input.name.trim();
  const records = readRecords();
  const conflict = sameNameConflict(records, name);
  if (conflict) return { ok: false, error: conflict };
  persist([...records, {
    id: `feature-req-${Date.now().toString(36)}`,
    seq: nextSeq(records),
    name,
    module: input.module,
    address: input.address.trim(),
    iconUrl: input.iconUrl,
    description: input.description.trim(),
    sort: input.sort,
    approvalStatus: 'pending',
    approvalSource: 'client',
    applicant,
    submittedAt: nowText(),
    updatedBy: applicant,
  }]);
  return { ok: true };
};

/** 客户端撤回待审批申请：仅 pending 可撤回，撤回即删除记录 */
export const withdrawFeatureEntryRequest = (id: string): void => {
  const records = readRecords();
  const target = records.find(record => record.id === id && record.approvalStatus === 'pending');
  if (!target) return;
  persist(records.filter(record => record.id !== id));
};

/** 客户端重新提交被驳回的申请：复用同 id，可携带修改后的内容，清空审批留痕回到待审批 */
export const resubmitFeatureEntryRequest = (
  id: string,
  input?: FeatureEntryInput,
): { ok: boolean; error?: string } => {
  const records = readRecords();
  const target = records.find(record => record.id === id && record.approvalStatus === 'rejected');
  if (!target) return { ok: false, error: '该申请不存在或已不在待提交状态' };
  const merged: FeatureEntryInput = {
    name: input?.name ?? target.name,
    module: input?.module ?? target.module,
    address: input?.address ?? target.address,
    iconUrl: input?.iconUrl ?? target.iconUrl,
    description: input?.description ?? target.description,
    sort: input?.sort ?? target.sort,
  };
  const invalid = validateInput(merged);
  if (invalid) return { ok: false, error: invalid };
  const name = merged.name.trim();
  const conflict = sameNameConflict(records, name, id);
  if (conflict) return { ok: false, error: conflict };
  persist(records.map(record => (record.id === id
    ? {
      ...record,
      name,
      module: merged.module,
      address: merged.address.trim(),
      iconUrl: merged.iconUrl,
      description: merged.description.trim(),
      sort: merged.sort,
      approvalStatus: 'pending' as const,
      submittedAt: nowText(),
      updatedBy: target.applicant ?? target.updatedBy,
      approver: undefined,
      approvedAt: undefined,
      rejectReason: undefined,
    }
    : record)));
  return { ok: true };
};

/** 申请人可见的申请记录：本人提交的客户端申请，按提交时间倒序 */
export const getMyFeatureEntryRequests = (applicant: string): FeatureEntryRequestRecord[] => {
  return readRecords()
    .filter(record => record.approvalSource === 'client' && record.applicant === applicant)
    .sort((a, b) => (b.submittedAt ?? '').localeCompare(a.submittedAt ?? ''));
};

/** 后台列表全量记录（目录 + 申请）：待审批置顶由列表侧排序，其余按排序值 */
export const getFeatureEntryRequests = (): FeatureEntryRequestRecord[] => readRecords();

/** 进入「常用功能」可选功能列表的口径：审批通过 + 后台直增（无需审批） */
export const getApprovedFeatureEntries = (): FeatureEntryRequestRecord[] => {
  return readRecords().filter(record => record.approvalStatus === 'approved' || record.approvalStatus === 'none');
};

// ===== 后台管理（特定模块配置） =====

export type SpecificModuleAdminInput = {
  name: string;
  module: FeatureEntryModule;
  address: string;
  iconUrl?: string;
  description: string;
  sort: number;
};

/** 后台新增特定模块：免审批直接上架 */
export const addSpecificModuleEntry = (input: SpecificModuleAdminInput, operator = FEATURE_ENTRY_ADMIN_NAME): { ok: boolean; error?: string } => {
  const invalid = validateInput(input);
  if (invalid) return { ok: false, error: invalid };
  const records = readRecords();
  const conflict = sameNameConflict(records, input.name.trim());
  if (conflict) return { ok: false, error: conflict === '该功能入口正在审批中，请在「我的申请」中查看进度' ? '同名功能入口正在审批中，可通过后再编辑' : conflict };
  persist([...records, {
    id: `feature-req-${Date.now().toString(36)}`,
    seq: nextSeq(records),
    name: input.name.trim(),
    module: input.module,
    address: input.address.trim(),
    iconUrl: input.iconUrl,
    description: input.description.trim(),
    sort: input.sort,
    approvalStatus: 'none',
    approvalSource: 'admin',
    publishDate: todayText(),
    updatedBy: operator,
    updatedAt: nowText(),
  }]);
  return { ok: true };
};

/** 后台编辑：patch 式更新内容与排序，保留审批结论与留痕 */
export const updateSpecificModuleEntry = (
  id: string,
  patch: Partial<Pick<FeatureEntryRequestRecord, 'name' | 'module' | 'address' | 'iconUrl' | 'description' | 'sort'>>,
  operator = FEATURE_ENTRY_ADMIN_NAME,
): void => {
  const time = nowText();
  const next = getFeatureEntryRequests().map(record => (record.id === id
    ? { ...record, ...patch, updatedBy: operator, updatedAt: time }
    : record));
  persist(next);
};

export const deleteSpecificModuleEntry = (id: string): void => {
  persist(getFeatureEntryRequests().filter(record => record.id !== id));
};

/** 后台通过：pending → approved，回填发布日期与审批留痕，并向申请人推送一条 i吉祥 应用消息 */
export const approveFeatureEntryRequest = (id: string, approver = FEATURE_ENTRY_ADMIN_NAME): void => {
  const records = readRecords();
  const target = records.find(record => record.id === id && record.approvalStatus === 'pending');
  if (!target) return;
  persist(records.map(record => (record.id === id && record.approvalStatus === 'pending'
    ? {
      ...record,
      approvalStatus: 'approved' as const,
      publishDate: record.publishDate || todayText(),
      approver,
      approvedAt: nowText(),
      rejectReason: undefined,
    }
    : record)));
  pushAppNotice({
    text: `你申请的功能入口「${target.name}」已通过审批，已加入「工作门户 - 常用功能」的可选功能列表。`,
  });
};

/** 后台驳回：原因必填，为空直接不写盘；向申请人推送一条 i吉祥 应用消息 */
export const rejectFeatureEntryRequest = (id: string, reason: string, approver = FEATURE_ENTRY_ADMIN_NAME): void => {
  const trimmed = reason.trim();
  if (!trimmed) return;
  const records = readRecords();
  const target = records.find(record => record.id === id && record.approvalStatus === 'pending');
  if (!target) return;
  persist(records.map(record => (record.id === id && record.approvalStatus === 'pending'
    ? {
      ...record,
      approvalStatus: 'rejected' as const,
      rejectReason: trimmed,
      approver,
      approvedAt: nowText(),
    }
    : record)));
  pushAppNotice({
    text: `你申请的功能入口「${target.name}」未通过审批。驳回原因：${trimmed}。可在「工作门户 - 常用功能 → 我的申请」中重新提交。`,
  });
};
