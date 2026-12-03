import { useEffect, useState } from 'react';
import { CheckCircle2, Image as ImageIcon, LayoutGrid, Plus, Search, X } from 'lucide-react';
import ContactPicker, { type ContactSelection } from '../ContactPicker';
import AdminPagination from './AdminPagination';
import { getUserGroups, subscribeUserGroups, type UserGroupRecord } from '../../data/userGroups';
import {
  CARD_APPROVAL_LABEL,
  CARD_LISTING_LABEL,
  PC_CARD_ADMIN_NAME,
  adminApproval,
  approvePcCard,
  deletePcCard,
  findTemplate,
  getCardListingState,
  getPcCards,
  nowText,
  rejectPcCard,
  setPcCardEnabled,
  subscribePcCards,
  upsertPcCards,
  type CardApprovalStatus,
  type CardListingState,
  type PcWorkbenchCardConfig,
} from '../../data/pcWorkbenchCards';
import { CARD_ICON_ACCEPT_ATTR, isValidCardAddress, readCardIconAsDataUrl } from '../../utils/cardIcon';

/** 每页条数（规范 6.3：统一 10 条） */
const PAGE_SIZE = 10;

type EditorMode = 'edit' | null;
type CardDraft = {
  kind: 'component' | 'link';
  id: string;
  componentKey?: string;
  title: string;
  description: string;
  iconUrl?: string;
  availability: 'all' | 'scoped';
  rangeTargets: ContactSelection[];
  entryUrl?: string;
  detailUrl?: string;
  enabled: boolean;
  sort: number;
};

/** 审批徽标配色（与帮助与反馈页状态徽标同一体系） */
const listingTone: Record<CardListingState, string> = {
  listed: 'bg-emerald-50 text-emerald-700',
  disabled: 'bg-gray-100 text-gray-500',
  unlisted: 'bg-gray-100 text-gray-500',
};

const approvalTone: Record<CardApprovalStatus, string> = {
  none: 'text-gray-400',
  pending: 'text-amber-600',
  approved: 'text-emerald-600',
  rejected: 'text-red-600',
};

/**
 * 卡片编辑弹框的唯一字段清单（新增 / 配置共用同一份）。
 * 字段顺序、标签、是否整行、必填范围、占位与补充说明全部集中在此，
 * 渲染与校验都读这份清单，避免「新增」与「配置」两套字段各自漂移。
 */
type CardFieldKey = 'title' | 'description' | 'iconUrl' | 'entryUrl' | 'detailUrl';
type CardKind = CardDraft['kind'];

type CardFieldSpec = {
  key: CardFieldKey;
  label: string;
  /** 对哪些卡片类型必填（应用入口卡片的图标与地址必填；内置组件卡片由模板兜底） */
  requiredFor: CardKind[];
  /** 必填校验未通过时的提示语 */
  emptyMessage: string;
  /** 占满整行的字段（描述、图标） */
  fullRow?: boolean;
  placeholder?: Record<CardKind, string>;
  /** 标签右侧补充说明 */
  hint?: Record<CardKind, string>;
};

const CARD_FIELDS: CardFieldSpec[] = [
  {
    key: 'title',
    label: '卡片标题',
    requiredFor: ['component', 'link'],
    emptyMessage: '请填写卡片标题',
    placeholder: { component: '覆盖模板默认标题', link: '请输入卡片标题' },
  },
  {
    key: 'description',
    label: '卡片描述',
    requiredFor: ['component', 'link'],
    emptyMessage: '请填写卡片描述',
    fullRow: true,
    placeholder: { component: '用于后台列表与前台辅助说明', link: '用于后台列表与前台辅助说明' },
  },
  {
    key: 'iconUrl',
    label: '卡片图标',
    requiredFor: ['link'],
    emptyMessage: '请上传卡片图标',
    fullRow: true,
    hint: { component: '（PNG / JPEG / WebP，≤512KB；不传则用模板默认图标）', link: '（PNG / JPEG / WebP，≤512KB）' },
  },
  {
    key: 'entryUrl',
    label: '主地址',
    requiredFor: ['link'],
    emptyMessage: '请填写卡片主地址',
    placeholder: { component: '为空时使用模板默认主入口', link: '站内 /... 或 http(s)://...' },
  },
  {
    key: 'detailUrl',
    label: '详情地址（"更多"）',
    requiredFor: ['link'],
    emptyMessage: '请填写卡片详情地址',
    placeholder: { component: '为空时使用模板默认', link: '站内 /... 或 http(s)://...' },
  },
];

/** 入口配置区承载的字段（按清单顺序渲染） */
const ADDRESS_FIELD_KEYS: CardFieldKey[] = ['entryUrl', 'detailUrl'];

const fieldSpec = (key: CardFieldKey) => CARD_FIELDS.find(field => field.key === key)!;
const isFieldRequired = (key: CardFieldKey, kind: CardKind) => fieldSpec(key).requiredFor.includes(kind);
const fieldPlaceholder = (key: CardFieldKey, kind: CardKind) => fieldSpec(key).placeholder?.[kind] ?? '';

/** 卡片类型文案（弹框首行只读字段，两种类型结构一致） */
const cardKindLabel = (draft: CardDraft) => (draft.kind === 'component'
  ? `内置组件卡片 · 模板：${findTemplate(draft.componentKey ?? '')?.name ?? draft.componentKey}（不可修改）`
  : '应用入口卡片（不可修改）');

/** 新增卡片固定为应用入口卡片；内置组件卡片由已注册模板登记，不走新增流程 */
const emptyDraft = (): CardDraft => ({
  kind: 'link',
  id: `pc-card-link-${Date.now().toString(36)}`,
  title: '',
  description: '',
  iconUrl: '',
  availability: 'all',
  rangeTargets: [],
  entryUrl: '',
  detailUrl: '',
  enabled: true,
  sort: 99,
});

/** 管理后台-PC 工作台：卡片目录管理（ApplicationManagement 内 Tab 内容） */
export default function PcWorkbenchAdmin() {
  const [cards, setCards] = useState<PcWorkbenchCardConfig[]>(getPcCards);
  const [userGroupsLive, setUserGroupsLive] = useState<UserGroupRecord[]>(getUserGroups);
  const [toast, setToast] = useState('');
  const [toastError, setToastError] = useState(false);
  const [typeFilterDraft, setTypeFilterDraft] = useState<'全部' | 'component' | 'link'>('全部');
  const [rangeFilterDraft, setRangeFilterDraft] = useState<'全部' | 'all' | 'scoped'>('全部');
  const [listingFilterDraft, setListingFilterDraft] = useState<'全部' | CardListingState>('全部');
  const [approvalFilterDraft, setApprovalFilterDraft] = useState<'全部' | CardApprovalStatus>('全部');
  const [keywordDraft, setKeywordDraft] = useState('');
  // 已应用的筛选条件（草稿值点「查询」后才落到这里，规范 3.3）
  const [typeFilter, setTypeFilter] = useState<'全部' | 'component' | 'link'>('全部');
  const [rangeFilter, setRangeFilter] = useState<'全部' | 'all' | 'scoped'>('全部');
  const [listingFilter, setListingFilter] = useState<'全部' | CardListingState>('全部');
  const [approvalFilter, setApprovalFilter] = useState<'全部' | CardApprovalStatus>('全部');
  const [keyword, setKeyword] = useState('');
  const [page, setPage] = useState(1);
  const [editorMode, setEditorMode] = useState<EditorMode>(null);
  const [draft, setDraft] = useState<CardDraft>(emptyDraft);
  const [isCreate, setIsCreate] = useState(false);
  const [rangeTargetsDraft, setRangeTargetsDraft] = useState<ContactSelection[]>([]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  // 审批动作：通过 / 驳回 / 停用 均走确认弹框（规范 7）
  const [approveId, setApproveId] = useState<string | null>(null);
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [disableId, setDisableId] = useState<string | null>(null);

  useEffect(() => subscribePcCards(() => setCards(getPcCards())), []);
  useEffect(() => subscribeUserGroups(() => setUserGroupsLive(getUserGroups())), []);

  const showToast = (message: string, isError = false) => {
    setToast(message);
    setToastError(isError);
    window.setTimeout(() => { setToast(''); setToastError(false); }, 2200);
  };

  const visibleCards = cards
    .filter(card => typeFilter === '全部' || card.kind === typeFilter)
    .filter(card => rangeFilter === '全部' || card.availability === rangeFilter)
    .filter(card => listingFilter === '全部' || getCardListingState(card) === listingFilter)
    .filter(card => approvalFilter === '全部' || card.approvalStatus === approvalFilter)
    .filter(card => {
      const kw = keyword.trim();
      if (!kw) return true;
      const template = card.kind === 'component' ? findTemplate(card.componentKey) : undefined;
      return card.title.includes(kw)
        || card.description.includes(kw)
        || (template?.name ?? '').includes(kw)
        || (card.applicant ?? '').includes(kw)
        || (card.approver ?? '').includes(kw)
        || card.rangeTargets.some(target => target.name.includes(kw));
    })
    // 待审批置顶，其余按排序值（不改写 sort）
    .sort((a, b) => {
      const rank = (card: PcWorkbenchCardConfig) => (card.approvalStatus === 'pending' ? 0 : 1);
      return rank(a) - rank(b) || a.sort - b.sort;
    });

  const pendingCount = cards.filter(card => card.approvalStatus === 'pending').length;
  const totalPages = Math.max(1, Math.ceil(visibleCards.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedCards = visibleCards.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  // 审批/停用后行数变化时夹紧页码，避免停在越界空页
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const applyFilters = () => {
    setTypeFilter(typeFilterDraft);
    setRangeFilter(rangeFilterDraft);
    setListingFilter(listingFilterDraft);
    setApprovalFilter(approvalFilterDraft);
    setKeyword(keywordDraft);
    setPage(1);
  };

  const resetFilters = () => {
    setTypeFilterDraft('全部');
    setRangeFilterDraft('全部');
    setListingFilterDraft('全部');
    setApprovalFilterDraft('全部');
    setKeywordDraft('');
    setTypeFilter('全部');
    setRangeFilter('全部');
    setListingFilter('全部');
    setApprovalFilter('全部');
    setKeyword('');
    setPage(1);
  };

  const openCreate = () => {
    setDraft({ ...emptyDraft(), sort: cards.length + 1 });
    setRangeTargetsDraft([]);
    setIsCreate(true);
    setEditorMode('edit');
    // 新增后回第 1 页，避免新卡片落在未访问的页（规范 6.3）
    setPage(1);
  };

  const openEdit = (card: PcWorkbenchCardConfig) => {
    setDraft({ ...card });
    setRangeTargetsDraft(card.rangeTargets);
    setIsCreate(false);
    setEditorMode('edit');
  };

  const saveDraft = () => {
    // 必填校验与弹框字段标记同源（CARD_FIELDS），避免两处规则各自维护后不一致
    const missing = CARD_FIELDS.find(field => isFieldRequired(field.key, draft.kind)
      && !String(draft[field.key] ?? '').trim());
    if (missing) { showToast(missing.emptyMessage, true); return; }
    if (!isValidCardAddress(draft.entryUrl ?? '')) { showToast('主地址仅支持站内 /... 路径或合法 http/https 地址', true); return; }
    if (!isValidCardAddress(draft.detailUrl ?? '')) { showToast('详情地址仅支持站内 /... 路径或合法 http/https 地址', true); return; }
    if (draft.availability === 'scoped') {
      if (rangeTargetsDraft.length === 0) { showToast('请选择可用范围（至少一项）', true); return; }
      const invalid = rangeTargetsDraft.filter(item => item.kind === 'user-group' && !userGroupsLive.some(group => group.id === item.id.replace(/^group:/, '')));
      if (invalid.length > 0) { showToast('存在已失效的用户组，请移除或重新选择', true); return; }
    }
    const rangeTargets = draft.availability === 'all' ? [] : rangeTargetsDraft;
    const base = { title: draft.title.trim(), description: draft.description.trim(), iconUrl: draft.iconUrl, availability: draft.availability === 'all' ? ('all' as const) : ('scoped' as const), rangeTargets, entryUrl: (draft.entryUrl ?? '').trim(), detailUrl: (draft.detailUrl ?? '').trim(), enabled: draft.enabled, sort: draft.sort };
    // 编辑必须保留原审批字段（字面量重建会把审批留痕清空）；新增为后台登记 → 无需审批直接生效
    const existing = cards.find(card => card.id === draft.id);
    const approval = existing
      ? {
        approvalStatus: existing.approvalStatus,
        approvalSource: existing.approvalSource,
        applicant: existing.applicant,
        submittedAt: existing.submittedAt,
        approver: existing.approver,
        approvedAt: existing.approvedAt,
        rejectReason: existing.rejectReason,
        // admin 卡编辑保存也算一次后台变更：刷新最近变更时间与操作人；审批结论字段一律不动
        statusChangedAt: existing.approvalSource === 'admin' ? nowText() : existing.statusChangedAt,
        statusChangedBy: existing.approvalSource === 'admin' ? PC_CARD_ADMIN_NAME : existing.statusChangedBy,
      }
      : adminApproval();
    // 上架即展示：defaultVisible 恒为 true，不再是配置项（数据模型保留字段仅为兼容历史偏好）
    const next: PcWorkbenchCardConfig = draft.kind === 'component'
      ? { ...approval, kind: 'component' as const, id: draft.id, componentKey: String(draft.componentKey), defaultVisible: true, ...base }
      : { ...approval, kind: 'link' as const, id: draft.id, defaultVisible: true, ...base, entryUrl: base.entryUrl };
    upsertPcCards([next]);
    setEditorMode(null);
    showToast(isCreate ? '卡片已创建' : '卡片配置已保存');
  };

  const confirmApprove = () => {
    if (!approveId) return;
    approvePcCard(approveId);
    setApproveId(null);
    showToast('已通过，卡片进入用户端「添加卡片」');
  };

  const confirmReject = () => {
    if (!rejectId || !rejectReason.trim()) return;
    rejectPcCard(rejectId, rejectReason);
    setRejectId(null);
    setRejectReason('');
    showToast('已驳回，申请人可见原因');
  };

  const confirmDisable = () => {
    if (!disableId) return;
    setPcCardEnabled(disableId, false);
    setDisableId(null);
    showToast('已停用，该卡片已从用户门户移除');
  };

  const toggleEnable = (card: PcWorkbenchCardConfig) => {
    if (card.enabled) {
      setDisableId(card.id);
      return;
    }
    setPcCardEnabled(card.id, true);
    showToast('已启用，卡片已直接展示在用户门户');
  };

  const executeDelete = () => {
    if (!confirmDeleteId) return;
    deletePcCard(confirmDeleteId);
    setConfirmDeleteId(null);
    showToast('卡片已删除');
  };

  const templateName = (card: PcWorkbenchCardConfig) => card.kind === 'component' ? (findTemplate(card.componentKey)?.name ?? `未知模板（${card.componentKey}）`) : '—';
  const templateUnavailable = (card: PcWorkbenchCardConfig) => card.kind === 'component' && !findTemplate(card.componentKey);
  /** 「申请/编辑人」列时间：client 卡为提交时间；admin 卡为最近后台变更时间（编辑保存会刷新） */
  const requestTimeText = (card: PcWorkbenchCardConfig) => card.approvalSource === 'admin' ? (card.statusChangedAt || card.submittedAt) : card.submittedAt;

  return (
    <div className="grid grid-cols-1 gap-4 p-5">
      {toast && (
        <div className={`fixed right-8 top-20 z-50 flex items-center gap-2 rounded px-4 py-2 text-sm text-white shadow-lg ${toastError ? 'bg-red-600' : 'bg-gray-900'}`}>
          <CheckCircle2 size={16} className={toastError ? 'text-red-100' : 'text-green-300'} />
          {toast}
        </div>
      )}

      <div className="bg-white px-4 py-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">PC 工作台</h3>
            <p className="mt-1 text-sm text-gray-500">管理 PC 个人门户卡片：内置组件卡片与应用入口卡片。</p>
          </div>
          <button onClick={openCreate} className="inline-flex h-9 items-center gap-1 rounded bg-[#337AB7] px-4 font-medium text-white hover:bg-[#5695C4]">
            <Plus size={16} />新增卡片
          </button>
        </div>
      </div>

      {/* 筛选区：标签 + 控件（规范 3.1），草稿值 + 查询 + 重置（3.3），控件统一 36px（3.2） */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <label className="flex items-center gap-2">
            <span className="shrink-0 text-sm text-gray-600">关键词</span>
            <div className="relative w-64">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={keywordDraft}
                onChange={event => setKeywordDraft(event.target.value)}
                onKeyDown={event => { if (event.key === 'Enter') applyFilters(); }}
                placeholder="请输入卡片名称、模板、申请人或审批人"
                className="h-9 w-full rounded border border-gray-300 pl-9 pr-3 text-sm outline-none focus:border-[#337AB7]"
              />
            </div>
          </label>
          <label className="flex items-center gap-2">
            <span className="shrink-0 text-sm text-gray-600">卡片类型</span>
            <select value={typeFilterDraft} onChange={event => setTypeFilterDraft(event.target.value as '全部' | 'component' | 'link')} className="h-9 rounded border border-gray-300 bg-white px-3 text-sm text-gray-700 outline-none focus:border-[#337AB7]">
              <option value="全部">全部</option>
              <option value="component">内置组件卡片</option>
              <option value="link">应用入口卡片</option>
            </select>
          </label>
          <label className="flex items-center gap-2">
            <span className="shrink-0 text-sm text-gray-600">可用范围</span>
            <select value={rangeFilterDraft} onChange={event => setRangeFilterDraft(event.target.value as '全部' | 'all' | 'scoped')} className="h-9 rounded border border-gray-300 bg-white px-3 text-sm text-gray-700 outline-none focus:border-[#337AB7]">
              <option value="全部">全部</option>
              <option value="all">全员</option>
              <option value="scoped">部分成员</option>
            </select>
          </label>
          <label className="flex items-center gap-2">
            <span className="shrink-0 text-sm text-gray-600">上架状态</span>
            <select value={listingFilterDraft} onChange={event => setListingFilterDraft(event.target.value as '全部' | CardListingState)} className="h-9 rounded border border-gray-300 bg-white px-3 text-sm text-gray-700 outline-none focus:border-[#337AB7]">
              <option value="全部">全部</option>
              <option value="listed">已上架</option>
              <option value="disabled">已停用</option>
              <option value="unlisted">未上架</option>
            </select>
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <label className="flex items-center gap-2">
            <span className="shrink-0 text-sm text-gray-600">审批状态</span>
            <select value={approvalFilterDraft} onChange={event => setApprovalFilterDraft(event.target.value as '全部' | CardApprovalStatus)} className="h-9 rounded border border-gray-300 bg-white px-3 text-sm text-gray-700 outline-none focus:border-[#337AB7]">
              <option value="全部">全部</option>
              <option value="none">无需审批</option>
              <option value="pending">待审批</option>
              <option value="approved">已通过</option>
              <option value="rejected">已驳回</option>
            </select>
          </label>
          <button type="button" onClick={applyFilters} className="h-9 rounded bg-[#337AB7] px-5 text-sm font-medium text-white hover:bg-[#5695C4] active:bg-[#215991]">查询</button>
          <button type="button" onClick={resetFilters} className="h-9 rounded border border-gray-300 bg-white px-5 text-sm text-gray-700 hover:bg-gray-50">重置</button>
          <span className="text-xs text-gray-400">
            共 {visibleCards.length} / {cards.length} 张卡片
            {pendingCount > 0 && <span className="ml-2 text-amber-600">· 待审批 {pendingCount}</span>}
          </span>
        </div>
      </div>

      <div data-requirement-id="pc-card-approval">
      <div data-requirement-id="pc-card-publishing">
        <div className="overflow-x-auto rounded-lg bg-white shadow-sm">
        <table className="w-full min-w-[1240px] text-left">
          <thead className="border-b border-gray-200 bg-[#FAFAFA] text-xs text-gray-500">
            <tr>
              <th className="w-[250px] whitespace-nowrap px-4 py-3 font-medium">卡片</th>
              <th className="w-[130px] whitespace-nowrap px-4 py-3 font-medium">类型</th>
              <th className="w-[170px] whitespace-nowrap px-4 py-3 font-medium">可用范围</th>
              <th className="w-[116px] whitespace-nowrap px-4 py-3 font-medium">状态</th>
              <th className="w-[70px] whitespace-nowrap px-4 py-3 font-medium">排序</th>
              <th className="w-[110px] whitespace-nowrap px-4 py-3 font-medium">申请/编辑人</th>
              <th className="w-[130px] whitespace-nowrap px-4 py-3 font-medium">审批人</th>
              <th className="sticky right-0 w-[240px] whitespace-nowrap border-l border-gray-200 bg-[#FAFAFA] px-4 py-3 text-right font-medium shadow-[-6px_0_8px_-6px_rgba(0,0,0,0.12)]">操作</th>
            </tr>
          </thead>
          <tbody>
            {pagedCards.map(card => {
              const listing = getCardListingState(card);
              const isPending = card.approvalStatus === 'pending';
              const isRejected = card.approvalStatus === 'rejected';
              // 「发布配置」里的启用状态已改为只读，停用/启用只能走行内操作（留痕），
              // 因此上限不再按 kind 区分，否则内置组件卡片将永久无法停用
              const canToggleListing = !isPending && !isRejected;
              return (
                <tr key={card.id} className="group border-b border-gray-100 hover:bg-gray-50/60">
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-3">
                      {card.iconUrl
                        ? <img src={card.iconUrl} alt={card.title} className="h-9 w-9 shrink-0 rounded-lg object-cover" />
                        : <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white ${card.kind === 'component' ? (findTemplate(card.componentKey)?.defaultIcon.tone ?? 'bg-gray-400') : 'bg-[#337AB7]'}`}><LayoutGrid size={16} /></div>}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-medium text-gray-900">{card.title}</span>
                          {card.approvalSource === 'client'
                            ? <span className="shrink-0 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#337AB7]">客户端申请</span>
                            : <span className="shrink-0 rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-semibold text-gray-500">后台新增</span>}
                          {templateUnavailable(card) && <span className="shrink-0 rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-red-600">组件不可用</span>}
                        </div>
                        <div className="mt-0.5 truncate text-xs text-gray-500">{card.description || '—'}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-4 text-gray-700">{card.kind === 'component' ? `内置组件 · ${templateName(card)}` : '应用入口'}</td>
                  <td className="px-4 py-4 text-gray-700">{card.availability === 'all' ? '全员' : `部分成员（${card.rangeTargets.length} 项）`}</td>
                  {/* 状态列：第一行上架状态（底色徽标），第二行审批状态（纯色文字） */}
                  <td className="px-4 py-4">
                    <span
                      className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-1 text-xs font-medium ${listingTone[listing]}`}
                      title={listing === 'disabled' ? '管理员已停用' : undefined}
                    >{CARD_LISTING_LABEL[listing]}</span>
                    <div className={`mt-1 whitespace-nowrap text-xs ${approvalTone[card.approvalStatus]}`}>{CARD_APPROVAL_LABEL[card.approvalStatus]}</div>
                  </td>
                  <td className="px-4 py-4 text-gray-500">{card.sort}</td>
                  <td className="px-4 py-4 text-gray-700">
                    <div className="truncate" title={card.applicant || '—'}>{card.applicant || '—'}</div>
                    {/* client 卡展示申请人提交时间；admin 卡编辑保存会刷新变更时间，展示最近变更 */}
                    <div className="mt-0.5 truncate text-[11px] text-gray-400" title={requestTimeText(card) || ''}>{requestTimeText(card) || '—'}</div>
                  </td>
                  <td className="px-4 py-4 text-gray-700">
                    <div className="truncate" title={card.approver || '—'}>{card.approver || '—'}</div>
                    <div className="mt-0.5 truncate text-[11px] text-gray-400" title={card.approvedAt || ''}>{card.approvedAt || '—'}</div>
                    {/* 驳回原因仅 rejected 有值；无原因时保留占位行高，保证同表行高一致 */}
                    <div className={`mt-0.5 truncate text-xs ${card.rejectReason ? 'text-red-600' : 'text-transparent'}`} title={card.rejectReason || ''}>
                      {card.rejectReason || '\u00A0'}
                    </div>
                  </td>
                  <td className="sticky right-0 border-l border-gray-100 bg-white px-4 py-4 text-right shadow-[-6px_0_8px_-6px_rgba(0,0,0,0.12)] transition-colors group-hover:bg-gray-50">
                    <div className="flex items-center justify-end gap-3 whitespace-nowrap">
                      {canToggleListing && (card.enabled
                        ? <button onClick={() => toggleEnable(card)} className="text-[#337AB7] hover:underline">停用</button>
                        : <button onClick={() => toggleEnable(card)} className="text-[#337AB7] hover:underline">启用</button>)}
                      {!canToggleListing && (
                        <span className="cursor-not-allowed whitespace-nowrap text-gray-300" title={isPending ? '待审批，通过后再上架' : '已驳回的申请不可上架'}>{card.enabled ? '停用' : '启用'}</span>
                      )}
                      {isPending
                        ? <button onClick={() => setApproveId(card.id)} className="text-[#337AB7] hover:underline">通过</button>
                        : <span className="cursor-not-allowed text-gray-300" title={isRejected ? '已驳回的申请不可直接通过' : '无需审批，已直接生效'}>通过</span>}
                      {isPending && <button onClick={() => { setRejectId(card.id); setRejectReason(''); }} className="text-red-600 hover:underline">驳回</button>}
                      <button onClick={() => openEdit(card)} className="text-[#337AB7] hover:underline">配置</button>
                      {card.kind === 'link' && !isPending && (
                        <button onClick={() => setConfirmDeleteId(card.id)} className="text-red-500 hover:underline">删除</button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {visibleCards.length === 0 && (
              <tr><td colSpan={8} className="px-4 py-12 text-center text-sm text-gray-400">暂无符合条件的卡片</td></tr>
            )}
          </tbody>
        </table>
        </div>
        <AdminPagination total={visibleCards.length} page={currentPage} pageSize={PAGE_SIZE} onChange={setPage} />
      </div>
      </div>

      {/* 卡片配置编辑 */}
      {editorMode === 'edit' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
          <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg bg-white shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-6 py-4">
              <div>
                <h3 className="text-lg font-semibold text-gray-900">{isCreate ? '新增卡片' : '配置卡片'}</h3>
                <p className="mt-1 text-xs text-gray-500">新增与配置共用同一套字段；卡片类型由列表或模板决定，不可在此更改。</p>
              </div>
              <button onClick={() => setEditorMode(null)} className="text-gray-400 hover:text-gray-700"><X size={20} /></button>
            </div>
            <div className="scrollbar-hover min-h-0 flex-1 overflow-y-auto px-4 py-4">
              <section data-requirement-id="pc-card-basics">
                <p className="mb-1.5 text-xs font-semibold text-gray-500">基础信息</p>
                {/* 表格式对齐（规范 §7）：128px 标签列浅灰右对齐，字段列固定宽度，新增/配置共用同一份 CARD_FIELDS */}
                <div className="grid grid-cols-[128px_minmax(0,1fr)]">
                  <span className="bg-gray-50 px-4 py-3 text-right text-sm text-gray-700">卡片类型</span>
                  <div className="p-3">
                    <input value={cardKindLabel(draft)} readOnly className="h-9 w-full max-w-md cursor-not-allowed rounded border border-gray-200 bg-gray-50 px-3 text-sm text-gray-500 outline-none" />
                  </div>
                </div>
                <div className="grid grid-cols-[128px_minmax(0,1fr)]">
                  <span className="bg-gray-50 px-4 py-3 text-right text-sm text-gray-700">{isFieldRequired('title', draft.kind) && <span className="text-red-500">* </span>}卡片标题</span>
                  <div className="p-3">
                    <input
                      value={draft.title ?? ''}
                      onChange={event => setDraft(prev => ({ ...prev, title: event.target.value }))}
                      placeholder={fieldPlaceholder('title', draft.kind)}
                      className="h-9 w-full max-w-md rounded border border-gray-300 px-3 text-sm outline-none focus:border-[#337AB7]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-[128px_minmax(0,1fr)]">
                  <span className="bg-gray-50 px-4 py-3 text-right text-sm text-gray-700">{isFieldRequired('description', draft.kind) && <span className="text-red-500">* </span>}卡片描述</span>
                  <div className="p-3">
                    <input
                      value={draft.description ?? ''}
                      onChange={event => setDraft(prev => ({ ...prev, description: event.target.value }))}
                      placeholder={fieldPlaceholder('description', draft.kind)}
                      className="h-9 w-full max-w-md rounded border border-gray-300 px-3 text-sm outline-none focus:border-[#337AB7]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-[128px_minmax(0,1fr)]">
                  <span className="bg-gray-50 px-4 py-3 text-right text-sm text-gray-700">{isFieldRequired('iconUrl', draft.kind) && <span className="text-red-500">* </span>}卡片图标</span>
                  <div className="space-y-1.5 p-3">
                    {draft.iconUrl ? (
                      <div className="relative inline-block">
                        <img src={draft.iconUrl} alt="卡片图标" className="h-16 w-16 rounded border border-gray-200 object-cover" />
                        <button type="button" onClick={() => setDraft(prev => ({ ...prev, iconUrl: '' }))} className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full border border-gray-300 bg-white text-gray-500 hover:border-red-400 hover:text-red-500"><X size={12} /></button>
                      </div>
                    ) : (
                      <label className="flex h-16 w-16 cursor-pointer flex-col items-center justify-center rounded border border-dashed border-gray-300 bg-gray-50 hover:border-[#337AB7] hover:bg-blue-50/30">
                        <ImageIcon size={16} className="text-gray-400" />
                        <span className="mt-0.5 text-[10px] text-gray-500">上传图片</span>
                        <input type="file" accept={CARD_ICON_ACCEPT_ATTR} className="hidden" onChange={async event => {
                          const file = event.target.files?.[0];
                          if (!file) return;
                          const result = await readCardIconAsDataUrl(file);
                          if (result.error) showToast(result.error, true);
                          else setDraft(prev => ({ ...prev, iconUrl: result.dataUrl }));
                          event.target.value = '';
                        }} />
                      </label>
                    )}
                    {fieldSpec('iconUrl').hint && <p className="text-xs text-gray-400">{fieldSpec('iconUrl').hint[draft.kind]}</p>}
                  </div>
                </div>
              </section>

              <section data-requirement-id="pc-card-addresses" className="mt-2">
                <p className="mb-1.5 text-xs font-semibold text-gray-500">入口配置</p>
                {ADDRESS_FIELD_KEYS.map(key => (
                  <div key={key} className="grid grid-cols-[128px_minmax(0,1fr)]">
                    <span className="bg-gray-50 px-4 py-3 text-right text-sm text-gray-700">{isFieldRequired(key, draft.kind) && <span className="text-red-500">* </span>}{fieldSpec(key).label}</span>
                    <div className="p-3">
                      <input
                        value={String(draft[key] ?? '')}
                        onChange={event => setDraft(prev => ({ ...prev, [key]: event.target.value }))}
                        placeholder={fieldPlaceholder(key, draft.kind)}
                        className="h-9 w-full max-w-md rounded border border-gray-300 px-3 text-sm outline-none focus:border-[#337AB7]"
                      />
                    </div>
                  </div>
                ))}
              </section>

              {(() => {
                // 只读申请信息：仅客户端申请或已产生审批结论时展示（规范 6.4）
                const editing = cards.find(card => card.id === draft.id);
                if (!editing || (editing.approvalSource !== 'client' && editing.approvalStatus === 'none')) return null;
                return (
                  <section>
                    <p className="mb-1.5 mt-2 text-xs font-semibold text-gray-500">申请信息（只读）</p>
                    <div className="rounded bg-gray-50 px-4 py-3 text-sm text-gray-700">
                      <div className="grid grid-cols-2 gap-x-6 gap-y-2">
                        <p><span className="text-gray-400">申请人：</span>{editing.applicant || '—'}</p>
                        <p><span className="text-gray-400">提交时间：</span>{editing.submittedAt || '—'}</p>
                        <p><span className="text-gray-400">审批状态：</span><span className={approvalTone[editing.approvalStatus]}>{CARD_APPROVAL_LABEL[editing.approvalStatus]}</span></p>
                        <p><span className="text-gray-400">审批人：</span>{editing.approver || '—'}</p>
                        <p><span className="text-gray-400">审批时间：</span>{editing.approvedAt || '—'}</p>
                        {editing.statusChangedAt && (
                          <p><span className="text-gray-400">最近停用/启用：</span>{editing.statusChangedAt}{editing.statusChangedBy ? ` · ${editing.statusChangedBy}` : ''}</p>
                        )}
                      </div>
                      {editing.rejectReason && (
                        <p className="mt-2 border-t border-gray-200 pt-2 text-red-600"><span className="text-gray-400">驳回原因：</span>{editing.rejectReason}</p>
                      )}
                    </div>
                  </section>
                );
              })()}

              <section className="mt-2 text-sm text-gray-700" data-requirement-id="pc-card-availability">
                <p className="mb-1.5 text-xs font-semibold text-gray-500">发布配置</p>
                <div className="grid grid-cols-[128px_minmax(0,1fr)]">
                  <span className="bg-gray-50 px-4 py-3 text-right text-sm text-gray-700">可用范围</span>
                  <div className="space-y-1.5 p-3">
                    <select
                      value={draft.availability === 'all' ? 'all' : 'scoped'}
                      onChange={event => {
                        const value = event.target.value === 'all' ? 'all' : 'scoped';
                        setDraft(prev => ({ ...prev, availability: value }));
                        if (value === 'all') setRangeTargetsDraft([]);
                      }}
                      className="h-9 w-full max-w-md rounded border border-gray-300 bg-white px-3 text-sm outline-none focus:border-[#337AB7]"
                    >
                      <option value="all">全员</option>
                      <option value="scoped">部分成员</option>
                    </select>
                    {draft.availability === 'scoped' && (
                      <>
                        <ContactPicker
                          selections={rangeTargetsDraft}
                          onSelectionsChange={setRangeTargetsDraft}
                          tabs={['directory', 'user-groups']}
                          allowedKinds={['person', 'department', 'user-group']}
                          defaultTab="directory"
                          placeholder="点击以通讯录选择人员、部门或用户组"
                        />
                        {(() => {
                          const invalid = rangeTargetsDraft.filter(item => item.kind === 'user-group' && !userGroupsLive.some(group => group.id === item.id.replace(/^group:/, '')));
                          return invalid.length > 0 ? <p className="text-xs text-red-600">用户组「{invalid.map(item => item.name).join('、')}」已失效，请移除或重新选择。</p> : null;
                        })()}
                      </>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-[128px_minmax(0,1fr)]">
                  <span className="bg-gray-50 px-4 py-3 text-right text-sm text-gray-700">启用状态</span>
                  <div className="p-3">
                    <div className="flex h-9 w-full max-w-md items-center rounded border border-gray-200 bg-gray-50 px-3 text-sm text-gray-500">
                      {draft.enabled ? '已上架' : '已停用'}
                    </div>
                    <p className="mt-1.5 text-xs text-gray-400">停用 / 启用请在列表行内操作，以便记录操作人与时间。</p>
                  </div>
                </div>
                <div className="grid grid-cols-[128px_minmax(0,1fr)]">
                  <span className="bg-gray-50 px-4 py-3 text-right text-sm text-gray-700">排序</span>
                  <div className="p-3">
                    <input type="number" value={draft.sort ?? 0} onChange={event => setDraft(prev => ({ ...prev, sort: Number(event.target.value) || 0 }))} className="h-9 w-full max-w-md rounded border border-gray-300 px-3 text-sm outline-none focus:border-[#337AB7]" />
                  </div>
                </div>
                <p className="mt-2 px-1 text-xs text-gray-400">上架即展示：卡片上架后直接出现在用户门户，用户可在「编辑布局」中自行隐藏或调整位置。</p>
              </section>
            </div>
            <div className="flex shrink-0 justify-end gap-3 border-t border-gray-200 px-6 py-4">
              <button onClick={() => setEditorMode(null)} className="rounded border border-gray-300 px-4 py-2 text-gray-700 hover:bg-gray-50">取消</button>
              <button onClick={saveDraft} className="rounded bg-[#337AB7] px-4 py-2 font-medium text-white hover:bg-[#5695C4]">保存</button>
            </div>
          </div>
        </div>
      )}

      {/* 删除确认（仅应用入口卡片） */}
      {confirmDeleteId && (() => {
        const target = cards.find(card => card.id === confirmDeleteId);
        if (!target) return null;
        return (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/35 p-4">
            <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-2xl">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-bold text-gray-950">确认删除卡片</h3>
                  <p className="mt-1 text-sm leading-6 text-gray-500">删除后用户个人门户将立即移除该应用入口卡片。</p>
                </div>
                <button type="button" onClick={() => setConfirmDeleteId(null)} className="rounded p-1.5 text-gray-400 hover:bg-gray-100" title="关闭"><X size={18} /></button>
              </div>
              <div className="mt-5 rounded bg-gray-50 px-4 py-3 text-sm text-gray-700">
                <p><span className="text-gray-400">标题：</span>{target.title}</p>
                <p className="mt-2"><span className="text-gray-400">主地址：</span>{target.entryUrl || '—'}</p>
              </div>
              <div className="mt-6 flex justify-end gap-3">
                <button type="button" onClick={() => setConfirmDeleteId(null)} className="rounded border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50">取消</button>
                <button type="button" onClick={executeDelete} className="rounded bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700">确认删除</button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 通过确认 */}
      {approveId && (() => {
        const target = cards.find(card => card.id === approveId);
        if (!target) return null;
        return (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/35 p-4">
            <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-2xl">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-bold text-gray-950">通过该卡片申请？</h3>
                  <p className="mt-1 text-sm leading-6 text-gray-500">通过后卡片将直接展示在申请人的个人门户；申请人可在「编辑布局」中自行调整位置或隐藏。</p>
                </div>
                <button type="button" onClick={() => setApproveId(null)} className="rounded p-1.5 text-gray-400 hover:bg-gray-100" title="关闭"><X size={18} /></button>
              </div>
              <div className="mt-5 rounded bg-gray-50 px-4 py-3 text-sm text-gray-700">
                <p><span className="text-gray-400">标题：</span>{target.title}</p>
                <p className="mt-2"><span className="text-gray-400">申请人：</span>{target.applicant || '—'}</p>
                <p className="mt-2"><span className="text-gray-400">提交时间：</span>{target.submittedAt || '—'}</p>
                <p className="mt-2"><span className="text-gray-400">审批人：</span>{PC_CARD_ADMIN_NAME}</p>
              </div>
              <div className="mt-6 flex justify-end gap-3">
                <button type="button" onClick={() => setApproveId(null)} className="rounded border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50">取消</button>
                <button type="button" onClick={confirmApprove} className="rounded bg-[#337AB7] px-4 py-2 text-sm font-semibold text-white hover:bg-[#5695C4] active:bg-[#215991]">确认通过</button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 驳回（原因必填，客户端可见） */}
      {rejectId && (() => {
        const target = cards.find(card => card.id === rejectId);
        if (!target) return null;
        return (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/35 p-4">
            <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-2xl">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-bold text-gray-950">驳回该卡片申请</h3>
                  <p className="mt-1 text-sm leading-6 text-gray-500">驳回原因必填，申请人可在「我的申请」中查看并据此修改后重新提交。</p>
                </div>
                <button type="button" onClick={() => { setRejectId(null); setRejectReason(''); }} className="rounded p-1.5 text-gray-400 hover:bg-gray-100" title="关闭"><X size={18} /></button>
              </div>
              <div className="mt-5 rounded bg-gray-50 px-4 py-3 text-sm text-gray-700">
                <p><span className="text-gray-400">标题：</span>{target.title}</p>
                <p className="mt-2"><span className="text-gray-400">申请人：</span>{target.applicant || '—'}</p>
              </div>
              <label className="mt-4 block text-sm text-gray-700">驳回原因<span className="text-red-500"> *</span>
                <textarea
                  value={rejectReason}
                  onChange={event => setRejectReason(event.target.value.slice(0, 100))}
                  rows={3}
                  maxLength={100}
                  placeholder="请说明驳回原因，例如：该应用尚未在本平台备案"
                  className="mt-1.5 w-full resize-none rounded border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#337AB7]"
                />
                <span className="mt-1 block text-right text-xs text-gray-400">{rejectReason.length} / 100</span>
              </label>
              <div className="mt-4 flex justify-end gap-3">
                <button type="button" onClick={() => { setRejectId(null); setRejectReason(''); }} className="rounded border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50">取消</button>
                <button type="button" onClick={confirmReject} disabled={!rejectReason.trim()} className="rounded bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-400 disabled:hover:bg-gray-100">确认驳回</button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 停用确认（不留原因，只把状态返回申请人） */}
      {disableId && (() => {
        const target = cards.find(card => card.id === disableId);
        if (!target) return null;
        return (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/35 p-4">
            <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-2xl">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-bold text-gray-950">确认停用该卡片？</h3>
                  <p className="mt-1 text-sm leading-6 text-gray-500">停用后该卡片从所有用户门户移除；申请人会在「我的申请」看到「已停用」。</p>
                </div>
                <button type="button" onClick={() => setDisableId(null)} className="rounded p-1.5 text-gray-400 hover:bg-gray-100" title="关闭"><X size={18} /></button>
              </div>
              <div className="mt-5 rounded bg-gray-50 px-4 py-3 text-sm text-gray-700">
                <p><span className="text-gray-400">标题：</span>{target.title}</p>
                <p className="mt-2"><span className="text-gray-400">申请人：</span>{target.applicant || '—'}</p>
              </div>
              <div className="mt-6 flex justify-end gap-3">
                <button type="button" onClick={() => setDisableId(null)} className="rounded border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50">取消</button>
                <button type="button" onClick={confirmDisable} className="rounded bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700">确认停用</button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
