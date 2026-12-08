import { pushAppNotice } from './appNotices';
import { MAIN_USER_NAME } from './people';

/**
 * 工作门户-常用功能「没有我想要的功能入口」申请数据层（唯一事实源）。
 * 消费方：客户端个人门户（src/pages/Personal_Enterprise.tsx）、管理后台功能入口申请页（src/components/admin/FeatureEntryAdmin.tsx）。
 * 链路口径与业务系统申请（src/data/businessSystems.ts）、卡片申请（src/data/pcWorkbenchCards.ts）一致：
 * 客户端提交 → 后台审批 → i吉祥 应用消息通知申请人 → 通过的功能入口进入「常用功能」可选功能列表。
 */

export type FeatureEntryRequestType = '功能入口' | '业务系统' | '外部链接';
export type FeatureEntryRequestDomain = '运行' | '营销' | '管理' | '数据';
export type FeatureEntryRequestStatus = 'pending' | 'approved' | 'rejected';

/** 后台审批操作人：记录当前登录管理员姓名，不使用通用「系统管理员」 */
export const FEATURE_ENTRY_ADMIN_NAME = MAIN_USER_NAME;

/** 入口类型口径：与申请表单下拉一致 */
export const FEATURE_ENTRY_REQUEST_TYPES: FeatureEntryRequestType[] = ['功能入口', '业务系统', '外部链接'];
/** 所属领域口径：与申请表单下拉一致 */
export const FEATURE_ENTRY_REQUEST_DOMAINS: FeatureEntryRequestDomain[] = ['运行', '营销', '管理', '数据'];

export const FEATURE_ENTRY_STATUS_LABEL: Record<FeatureEntryRequestStatus, string> = {
  pending: '待审批',
  approved: '已通过',
  rejected: '已驳回',
};

export type FeatureEntryRequestRecord = {
  id: string;
  name: string;
  entryType: FeatureEntryRequestType;
  domain: FeatureEntryRequestDomain;
  description: string;
  applicant: string;
  /** 提交时间 YYYY-MM-DD HH:mm */
  submittedAt: string;
  approvalStatus: FeatureEntryRequestStatus;
  approver?: string;
  approvedAt?: string;
  /** rejected 时必填 */
  rejectReason?: string;
};

const STORAGE_KEY = 'ijx-feature-entry-requests-v1';
export const FEATURE_ENTRY_REQUESTS_EVENT = 'ijx-feature-entry-requests-change';

const canUseStorage = () => typeof window !== 'undefined' && Boolean(window.localStorage);

/** 当前时间：YYYY-MM-DD HH:mm（与 pcWorkbenchCards.nowText 同格式） */
const nowText = (): string => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** 统一补默认值（存量 storage / 异常数据兜底），不覆盖已有审批结论 */
const normalizeRecord = (record: FeatureEntryRequestRecord): FeatureEntryRequestRecord => ({
  ...record,
  entryType: FEATURE_ENTRY_REQUEST_TYPES.includes(record.entryType) ? record.entryType : '功能入口',
  domain: FEATURE_ENTRY_REQUEST_DOMAINS.includes(record.domain) ? record.domain : '管理',
  approvalStatus: record.approvalStatus ?? 'pending',
  description: record.description ?? '',
});

const readRecords = (): FeatureEntryRequestRecord[] => {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as FeatureEntryRequestRecord[]).map(normalizeRecord);
  } catch {
    return [];
  }
};

const persist = (records: FeatureEntryRequestRecord[]) => {
  if (!canUseStorage()) return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records.map(normalizeRecord)));
  window.dispatchEvent(new Event(FEATURE_ENTRY_REQUESTS_EVENT));
};

/** 订阅申请记录变化（自定义事件 + 跨标签 storage 事件） */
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

export type FeatureEntryRequestInput = {
  name: string;
  entryType: FeatureEntryRequestType;
  domain: FeatureEntryRequestDomain;
  description: string;
};

/** 同名校验口径：pending/approved 拒绝并提示去向，rejected 引导重新提交 */
const sameNameConflict = (records: FeatureEntryRequestRecord[], name: string, excludeId?: string): string | undefined => {
  const sameName = records.find(record => record.id !== excludeId && record.name.trim() === name);
  if (!sameName) return undefined;
  if (sameName.approvalStatus === 'pending') return '该功能入口正在审批中，请在「我的申请」中查看进度';
  if (sameName.approvalStatus === 'approved') return '该功能入口已存在，请在「常用功能」列表中查找';
  return '该功能入口曾被驳回，请在「我的申请」中重新提交';
};

/** 客户端提交功能入口申请 */
export const submitFeatureEntryRequest = (
  input: FeatureEntryRequestInput,
  applicant: string,
): { ok: boolean; error?: string } => {
  const name = input.name.trim();
  if (!name) return { ok: false, error: '请填写功能入口名称' };
  const records = readRecords();
  const conflict = sameNameConflict(records, name);
  if (conflict) return { ok: false, error: conflict };
  persist([...records, {
    id: `feature-req-${Date.now().toString(36)}`,
    name,
    entryType: input.entryType,
    domain: input.domain,
    description: input.description.trim(),
    applicant,
    submittedAt: nowText(),
    approvalStatus: 'pending',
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
  input?: FeatureEntryRequestInput,
): { ok: boolean; error?: string } => {
  const records = readRecords();
  const target = records.find(record => record.id === id && record.approvalStatus === 'rejected');
  if (!target) return { ok: false, error: '该申请不存在或已不在待提交状态' };
  const name = (input?.name ?? target.name).trim();
  if (!name) return { ok: false, error: '请填写功能入口名称' };
  const conflict = sameNameConflict(records, name, id);
  if (conflict) return { ok: false, error: conflict };
  persist(records.map(record => (record.id === id
    ? {
      ...record,
      name,
      entryType: input?.entryType ?? target.entryType,
      domain: input?.domain ?? target.domain,
      description: (input?.description ?? target.description).trim(),
      approvalStatus: 'pending' as const,
      submittedAt: nowText(),
      approver: undefined,
      approvedAt: undefined,
      rejectReason: undefined,
    }
    : record)));
  return { ok: true };
};

/** 申请人可见的申请记录：本人提交，按提交时间倒序 */
export const getMyFeatureEntryRequests = (applicant: string): FeatureEntryRequestRecord[] => {
  return readRecords()
    .filter(record => record.applicant === applicant)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
};

/** 后台列表全量申请记录：待审批置顶由列表侧排序，按提交时间倒序 */
export const getFeatureEntryRequests = (): FeatureEntryRequestRecord[] => {
  return readRecords().sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
};

/** 审批通过的功能入口（全量）：进入「常用功能」可选功能列表 */
export const getApprovedFeatureEntries = (): FeatureEntryRequestRecord[] => {
  return readRecords().filter(record => record.approvalStatus === 'approved');
};

/** 后台通过：pending → approved，回填审批留痕，并向申请人推送一条 i吉祥 应用消息 */
export const approveFeatureEntryRequest = (id: string, approver = FEATURE_ENTRY_ADMIN_NAME): void => {
  const records = readRecords();
  const target = records.find(record => record.id === id && record.approvalStatus === 'pending');
  if (!target) return;
  const next = records.map(record => (record.id === id && record.approvalStatus === 'pending'
    ? {
      ...record,
      approvalStatus: 'approved' as const,
      approver,
      approvedAt: nowText(),
      rejectReason: undefined,
    }
    : record));
  persist(next);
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
  const next = records.map(record => (record.id === id && record.approvalStatus === 'pending'
    ? {
      ...record,
      approvalStatus: 'rejected' as const,
      rejectReason: trimmed,
      approver,
      approvedAt: nowText(),
    }
    : record));
  persist(next);
  pushAppNotice({
    text: `你申请的功能入口「${target.name}」未通过审批。驳回原因：${trimmed}。可在「工作门户 - 常用功能 → 我的申请」中重新提交。`,
  });
};
