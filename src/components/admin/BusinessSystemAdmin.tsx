import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, CheckCircle2, LayoutGrid, Plus, Search, X } from 'lucide-react';
import AdminPagination from './AdminPagination';
import AdminTabs from './AdminTabs';
import {
  addBusinessSystem,
  approveBusinessSystem,
  BUSINESS_SYSTEM_ADMIN_NAME,
  BUSINESS_SYSTEM_APPROVAL_LABEL,
  BUSINESS_SYSTEM_CATEGORIES,
  businessSystemCategoryName,
  deleteBusinessSystem,
  getBusinessSystems,
  isSystemVisible,
  moveBusinessSystem,
  rejectBusinessSystem,
  subscribeBusinessSystems,
  updateBusinessSystem,
  type BusinessSystemApprovalStatus,
  type BusinessSystemCategory,
  type BusinessSystemRecord,
} from '../../data/businessSystems';
import { CARD_ICON_ACCEPT_ATTR, isValidCardAddress, readCardIconAsDataUrl } from '../../utils/cardIcon';

/** 每页条数（规范 6.3：统一 10 条） */
const PAGE_SIZE = 10;

type FormDraft = {
  id: number | null;
  name: string;
  category: BusinessSystemCategory | '';
  iconUrl: string;
  url: string;
  /** 只读展示：新增默认今天，编辑展示记录值 */
  publishDate: string;
};

const emptyDraft = (): FormDraft => ({
  id: null,
  name: '',
  category: '',
  iconUrl: '',
  url: '',
  publishDate: '',
});

const todayText = (): string => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** 状态列单一节点（规范 §6.4）：待审批 → 已上架（后台直建/审批通过）/ 待提交（驳回后待申请人重新提交），一枚徽标呈现 */
export type BusinessSystemStatusNode = '待审批' | '待提交' | '已上架';

const statusTone: Record<BusinessSystemStatusNode, string> = {
  待审批: 'bg-amber-50 text-amber-600',
  待提交: 'bg-sky-50 text-sky-700',
  已上架: 'bg-emerald-50 text-emerald-700',
};

const businessStatusNode = (system: BusinessSystemRecord): BusinessSystemStatusNode =>
  system.approvalStatus === 'pending' ? '待审批'
    : system.approvalStatus === 'rejected' ? '待提交'
      : '已上架';

/** 编辑弹框审批留痕的纯色文字配色 */
const approvalText: Record<BusinessSystemApprovalStatus, string> = {
  none: 'text-gray-400',
  pending: 'text-amber-600',
  approved: 'text-emerald-600',
  rejected: 'text-red-600',
};

/** 管理后台-业务系统管理：业务系统配置（目录增删改查 + 排序 + 客户端申请审批） */
export default function BusinessSystemAdmin() {
  const [systems, setSystems] = useState<BusinessSystemRecord[]>(getBusinessSystems);
  const [nameDraft, setNameDraft] = useState('');
  const [categoryDraft, setCategoryDraft] = useState<'全部' | BusinessSystemCategory>('全部');
  const [statusDraft, setStatusDraft] = useState<'全部' | BusinessSystemStatusNode>('全部');  // 已应用的筛选条件（草稿值点「查询」后才落到这里，规范 3.3）
  const [name, setName] = useState('');
  const [category, setCategory] = useState<'全部' | BusinessSystemCategory>('全部');
  const [status, setStatus] = useState<'全部' | BusinessSystemStatusNode>('全部');
  const [page, setPage] = useState(1);
  const [sortMode, setSortMode] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [isCreate, setIsCreate] = useState(false);
  const [draft, setDraft] = useState<FormDraft>(emptyDraft);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [approveId, setApproveId] = useState<number | null>(null);
  const [rejectId, setRejectId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [toast, setToast] = useState('');
  const [toastError, setToastError] = useState(false);

  useEffect(() => subscribeBusinessSystems(() => setSystems(getBusinessSystems())), []);

  const showToast = (message: string, isError = false) => {
    setToast(message);
    setToastError(isError);
    window.setTimeout(() => { setToast(''); setToastError(false); }, 2200);
  };

  const visibleSystems = systems
    .filter(system => isSystemVisible(system) || !sortMode)
    .filter(system => category === '全部' || system.category === category)
    .filter(system => status === '全部' || businessStatusNode(system) === status)
    .filter(system => {
      const kw = name.trim();
      if (!kw) return true;
      return system.name.toLowerCase().includes(kw.toLowerCase());
    })
    // 待审批置顶，其余按排序值（不改写 sort）
    .sort((a, b) => {
      const rank = (system: BusinessSystemRecord) => (system.approvalStatus === 'pending' ? 0 : 1);
      return rank(a) - rank(b) || a.sort - b.sort;
    });

  const totalPages = Math.max(1, Math.ceil(visibleSystems.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedSystems = visibleSystems.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  // 审批/删除后行数变化时夹紧页码，避免停在越界空页
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const applyFilters = () => {
    setName(nameDraft);
    setCategory(categoryDraft);
    setStatus(statusDraft);
    setPage(1);
  };

  const resetFilters = () => {
    setNameDraft('');
    setCategoryDraft('全部');
    setStatusDraft('全部');
    setName('');
    setCategory('全部');
    setStatus('全部');
    setPage(1);
  };

  // 进入排序模式时重置筛选：moveBusinessSystem 按完整上架序列交换 sort，
  // 若筛选仍生效，点「上移/下移」实际交换的对象可能与当前所见列表错位
  const toggleSortMode = () => {
    const next = !sortMode;
    setSortMode(next);
    if (next) {
      setNameDraft('');
      setCategoryDraft('全部');
      setStatusDraft('全部');
      setName('');
      setCategory('全部');
      setStatus('全部');
    }
    setPage(1);
  };

  const openCreate = () => {
    setDraft({ ...emptyDraft(), publishDate: todayText() });
    setIsCreate(true);
    setEditorOpen(true);
    setPage(1);
  };

  const openEdit = (system: BusinessSystemRecord) => {
    setDraft({
      id: system.id,
      name: system.name,
      category: system.category,
      iconUrl: system.iconUrl ?? '',
      url: system.url ?? '',
      publishDate: system.publishDate,
    });
    setIsCreate(false);
    setEditorOpen(true);
  };

  const saveDraft = () => {
    if (!draft.name.trim()) { showToast('请填写系统名称', true); return; }
    const category = draft.category;
    if (!category) { showToast('请选择类别', true); return; }
    if (!draft.url.trim()) { showToast('请填写系统地址', true); return; }
    if (!isValidCardAddress(draft.url)) { showToast('地址仅支持站内 /... 路径或合法 http/https 地址', true); return; }
    // 图标一律用户上传，不自动生成：新增必传；编辑可替换（存量无图标记录不强制重传）
    if (draft.id == null && !draft.iconUrl) { showToast('请上传系统图标', true); return; }
    if (draft.id == null) {
      const result = addBusinessSystem({
        name: draft.name,
        category,
        iconUrl: draft.iconUrl,
        url: draft.url,
        publishDate: draft.publishDate || undefined,
      });
      if (!result.ok) { showToast(result.error ?? '创建失败', true); return; }
      showToast('业务系统已创建');
    } else {
      updateBusinessSystem(draft.id, {
        name: draft.name.trim(),
        category,
        iconUrl: draft.iconUrl || undefined,
        url: draft.url.trim(),
      });
      showToast('业务系统已保存');
    }
    setEditorOpen(false);
  };

  const confirmApprove = () => {
    if (approveId == null) return;
    approveBusinessSystem(approveId);
    setApproveId(null);
    showToast('已通过，系统已在客户端业务系统页展示');
  };

  const confirmReject = () => {
    if (rejectId == null) return;
    rejectBusinessSystem(rejectId, rejectReason);
    setRejectId(null);
    setRejectReason('');
    showToast('已驳回，申请人可见原因');
  };

  const executeDelete = () => {
    if (confirmDeleteId == null) return;
    deleteBusinessSystem(confirmDeleteId);
    setConfirmDeleteId(null);
    showToast('业务系统已删除');
  };

  /** 审批留痕区（编辑弹框末尾只读）：客户端申请记录展示 */
  const editingApproval = draft.id != null
    ? systems.find(system => system.id === draft.id && system.approvalSource === 'client')
    : undefined;

  return (
    /* 页面骨架对齐后台列表管理基线（汇报管理-模板管理 Console 范式）：浅灰页底 + 多页签 + 白色页头（面包屑+筛选）+ 白色数据工作面 */
    <div data-requirement-id="admin-business-system-request" className="min-h-[calc(100vh-7rem)] w-full min-w-0 bg-[#eef1f5] pt-3 text-sm text-gray-800">
      {toast && (
        <div className={`fixed left-1/2 top-20 z-50 flex -translate-x-1/2 items-center gap-2 rounded px-4 py-2 text-sm text-white shadow-lg ${toastError ? 'bg-red-600' : 'bg-gray-900'}`}>
          <CheckCircle2 size={16} className={toastError ? 'text-red-100' : 'text-green-300'} />
          {toast}
        </div>
      )}
      <AdminTabs active="业务系统配置" />

      {/* 页面头部：面包屑 + 查询筛选区（规范 §2） */}
      <div className="bg-white px-8 py-4">
        <div className="mb-5 text-sm text-gray-500">
          首页 <span className="mx-2">/</span> 系统 <span className="mx-2">/</span> 业务系统管理 <span className="mx-2">/</span>
          <span className="text-gray-800">业务系统配置</span>
        </div>
        {/* 筛选区：标签 + 控件（规范 §3），草稿值 + 查询 + 重置（§3.3），不放记录计数（§6.6） */}
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm">
            <span className="text-gray-700">名称</span>
            <div className="relative w-64">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={nameDraft}
                onChange={event => setNameDraft(event.target.value)}
                onKeyDown={event => { if (event.key === 'Enter') applyFilters(); }}
                placeholder="请输入系统名称"
                className="h-9 w-full rounded border border-gray-300 pl-9 pr-3 outline-none focus:border-[#337AB7]"
              />
            </div>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <span className="text-gray-700">类别</span>
            <select value={categoryDraft} onChange={event => setCategoryDraft(event.target.value as '全部' | BusinessSystemCategory)} className="h-9 rounded border border-gray-300 bg-white px-3 outline-none focus:border-[#337AB7]">
              <option value="全部">全部</option>
              {BUSINESS_SYSTEM_CATEGORIES.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <span className="text-gray-700">状态</span>
            <select value={statusDraft} onChange={event => setStatusDraft(event.target.value as '全部' | BusinessSystemStatusNode)} className="h-9 rounded border border-gray-300 bg-white px-3 outline-none focus:border-[#337AB7]">
              <option value="全部">全部</option>
              <option value="待审批">待审批</option>
              <option value="待提交">待提交</option>
              <option value="已上架">已上架</option>
            </select>
          </label>
          <div className="ml-auto flex gap-2">
            <button type="button" onClick={applyFilters} className="rounded bg-[#337AB7] px-5 py-2 font-medium text-white hover:bg-[#5695C4]">查询</button>
            <button type="button" onClick={resetFilters} className="rounded border border-gray-300 bg-white px-5 py-2 text-gray-700 hover:bg-gray-50">重置</button>
          </div>
        </div>
      </div>

      {/* 白色数据工作面：操作栏 + 数据表格 + 分页（规范 §2） */}
      <div className="p-5">
        <div className="bg-white p-5">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <button onClick={openCreate} className="inline-flex items-center gap-1.5 rounded bg-[#337AB7] px-4 py-2 font-medium text-white hover:bg-[#5695C4]">
              <Plus size={15} />
              添加
            </button>
            <button onClick={toggleSortMode} className="rounded border border-gray-300 bg-white px-4 py-2 text-gray-700 hover:bg-gray-50">
              {sortMode ? '完成' : '排序'}
            </button>
          </div>

          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[1080px] border-collapse text-left">
              <thead>
                <tr className="bg-gray-50 text-gray-700">
                  <th className="w-[64px] whitespace-nowrap px-3 py-3 font-medium">编号</th>
                  <th className="whitespace-nowrap px-3 py-3 font-medium">名称</th>
                  <th className="w-[100px] whitespace-nowrap px-3 py-3 font-medium">类别</th>
                  <th className="w-[96px] whitespace-nowrap px-3 py-3 font-medium">状态</th>
                  <th className="w-[110px] whitespace-nowrap px-3 py-3 font-medium">发布日期</th>
                  <th className="w-[120px] whitespace-nowrap px-3 py-3 font-medium">更新人</th>
                  <th className="w-[200px] whitespace-nowrap px-3 py-3 font-medium">地址</th>
                  <th className="sticky right-0 w-[170px] whitespace-nowrap border-l border-gray-200 bg-gray-50 px-3 py-3 text-right font-medium">操作</th>
                </tr>
              </thead>
          <tbody className="divide-y divide-gray-100 bg-white">
            {pagedSystems.map(system => {
              const isPending = system.approvalStatus === 'pending';
              const statusNode = businessStatusNode(system);
              return (
                <tr key={system.id} className="group hover:bg-blue-50/40">
                  <td className="whitespace-nowrap px-3 py-3 text-gray-500">{system.id}</td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-3">
                      {system.iconUrl
                        ? <img src={system.iconUrl} alt={system.name} className="h-9 w-9 shrink-0 rounded-lg object-cover" />
                        : <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white ${system.color}`}><LayoutGrid size={16} /></div>}
                      <span className="truncate font-medium text-gray-900">{system.name}</span>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-gray-600">{businessSystemCategoryName(system.category)}</td>
                  {/* 状态列单一节点（规范 §6.4）：一枚徽标呈现 待审批/待提交/已上架 */}
                  <td className="px-3 py-3">
                    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-1 text-xs font-medium ${statusTone[statusNode]}`}>
                      {statusNode}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-gray-600">{system.publishDate || '—'}</td>
                  <td className="px-3 py-3 text-gray-600">
                    <div className="truncate" title={system.updatedBy || '—'}>{system.updatedBy || '—'}</div>
                    <div className="mt-0.5 truncate text-[11px] text-gray-400" title={system.updatedAt || system.submittedAt || ''}>
                      {system.approvalSource === 'client' ? (system.submittedAt || '—') : (system.updatedAt || '—')}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-gray-600">
                    <div className="truncate" title={system.url || ''}>{system.url || '—'}</div>
                  </td>
                  <td className="sticky right-0 border-l border-gray-100 bg-white px-3 py-3 text-right transition-colors group-hover:bg-blue-50/40">
                    {sortMode ? (
                      isPending || system.approvalStatus === 'rejected' ? (
                        <span className="whitespace-nowrap text-xs text-gray-300">待审批/待提交不参与排序</span>
                      ) : (
                        <div className="flex items-center justify-end gap-3 whitespace-nowrap">
                          <button onClick={() => moveBusinessSystem(system.id, 'up')} className="inline-flex items-center gap-1 text-[#337AB7] hover:underline"><ArrowUp size={14} />上移</button>
                          <button onClick={() => moveBusinessSystem(system.id, 'down')} className="inline-flex items-center gap-1 text-[#337AB7] hover:underline"><ArrowDown size={14} />下移</button>
                        </div>
                      )
                    ) : (
                      <div className="flex items-center justify-end gap-3 whitespace-nowrap">
                        {isPending
                          ? <button onClick={() => setApproveId(system.id)} className="text-[#337AB7] hover:underline">通过</button>
                          : <span className="cursor-not-allowed text-gray-300" title={system.approvalStatus === 'rejected' ? '待提交，申请人重新提交后可审批' : '无需审批，已直接生效'}>通过</span>}
                        {isPending && <button onClick={() => { setRejectId(system.id); setRejectReason(''); }} className="text-[#337AB7] hover:underline">驳回</button>}
                        <button onClick={() => openEdit(system)} className="text-[#337AB7] hover:underline">编辑</button>
                        {!isPending && <button onClick={() => setConfirmDeleteId(system.id)} className="text-[#337AB7] hover:underline">删除</button>}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
            {visibleSystems.length === 0 && (
              <tr><td colSpan={8} className="px-3 py-10 text-center text-gray-400">暂无符合条件的系统</td></tr>
            )}
          </tbody>
        </table>
          </div>
          <AdminPagination total={visibleSystems.length} page={currentPage} pageSize={PAGE_SIZE} onChange={setPage} />
        </div>
      </div>

      {/* 添加 / 编辑业务系统（表格式表单，同一弹框同一份字段清单，规范 §7；字段与参考设计一致：名称/类别/地址/图标/发布日期） */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
          <div className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-6 py-4">
              <h3 className="text-lg font-semibold text-gray-900">{isCreate ? '添加业务系统' : '编辑业务系统'}</h3>
              <button onClick={() => setEditorOpen(false)} className="text-gray-400 hover:text-gray-700"><X size={20} /></button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
              <div className="grid grid-cols-[128px_minmax(0,1fr)]">
                <span className="bg-gray-50 px-4 py-3 text-right text-sm text-gray-700"><span className="text-red-500">* </span>名称</span>
                <div className="p-3">
                  <input
                    value={draft.name}
                    onChange={event => setDraft(prev => ({ ...prev, name: event.target.value }))}
                    placeholder="请输入名称"
                    className="h-9 w-full rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-[#337AB7]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-[128px_minmax(0,1fr)]">
                <span className="bg-gray-50 px-4 py-3 text-right text-sm text-gray-700"><span className="text-red-500">* </span>类别</span>
                <div className="p-3">
                  <select
                    value={draft.category}
                    onChange={event => setDraft(prev => ({ ...prev, category: event.target.value as BusinessSystemCategory | '' }))}
                    className={`h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm outline-none focus:border-[#337AB7] ${draft.category ? 'text-gray-700' : 'text-gray-400'}`}
                  >
                    <option value="">请选择类别</option>
                    {BUSINESS_SYSTEM_CATEGORIES.map(cat => (
                      <option key={cat.id} value={cat.id}>{cat.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-[128px_minmax(0,1fr)]">
                <span className="bg-gray-50 px-4 py-3 text-right text-sm text-gray-700"><span className="text-red-500">* </span>地址</span>
                <div className="p-3">
                  <input
                    value={draft.url}
                    onChange={event => setDraft(prev => ({ ...prev, url: event.target.value }))}
                    placeholder="请输入系统访问地址"
                    className="h-9 w-full rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-[#337AB7]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-[128px_minmax(0,1fr)]">
                <span className="bg-gray-50 px-4 py-3 text-right text-sm text-gray-700">
                  {isCreate && <span className="text-red-500">* </span>}图标
                </span>
                <div className="space-y-1.5 p-3">
                  {/* 图标一律用户上传，不自动生成默认图标 */}
                  {draft.iconUrl ? (
                    <div className="relative inline-block">
                      <img src={draft.iconUrl} alt="系统图标" className="h-16 w-16 rounded-lg border border-gray-200 object-cover" />
                      <button type="button" onClick={() => setDraft(prev => ({ ...prev, iconUrl: '' }))} className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full border border-gray-300 bg-white text-gray-500 hover:border-red-400 hover:text-red-500"><X size={12} /></button>
                    </div>
                  ) : (
                    <label className="flex h-16 w-16 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-gray-300 bg-gray-50 hover:border-[#337AB7] hover:bg-blue-50/30">
                      <Plus size={16} className="text-gray-400" />
                      <span className="mt-0.5 text-[10px] text-gray-500">点击上传</span>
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
                  <p className="text-xs text-gray-400">建议尺寸60px*60px（PNG / JPEG / WebP）</p>
                </div>
              </div>
              <div className="grid grid-cols-[128px_minmax(0,1fr)]">
                <span className="bg-gray-50 px-4 py-3 text-right text-sm text-gray-700">发布日期</span>
                <div className="p-3 text-sm text-gray-700">
                  {draft.publishDate || '—'}
                  {isCreate && <p className="mt-1 text-xs text-gray-400">默认为今天，提交后由系统记录</p>}
                </div>
              </div>

              {/* 只读审批留痕：仅客户端申请记录展示（规范 §7） */}
              {editingApproval && (
                <section className="mt-2">
                  <p className="mb-1.5 text-xs font-semibold text-gray-500">申请信息（只读）</p>
                  <div className="rounded bg-gray-50 px-4 py-3 text-sm text-gray-700">
                    <div className="grid grid-cols-2 gap-x-6 gap-y-2">
                      <p><span className="text-gray-400">申请人：</span>{editingApproval.applicant || '—'}</p>
                      <p><span className="text-gray-400">提交时间：</span>{editingApproval.submittedAt || '—'}</p>
                      <p><span className="text-gray-400">审批状态：</span><span className={approvalText[editingApproval.approvalStatus]}>{BUSINESS_SYSTEM_APPROVAL_LABEL[editingApproval.approvalStatus]}</span></p>
                      <p><span className="text-gray-400">审批人：</span>{editingApproval.approver || '—'}</p>
                      <p><span className="text-gray-400">审批时间：</span>{editingApproval.approvedAt || '—'}</p>
                    </div>
                    {editingApproval.rejectReason && (
                      <p className="mt-2 border-t border-gray-200 pt-2 text-red-600"><span className="text-gray-400">驳回原因：</span>{editingApproval.rejectReason}</p>
                    )}
                  </div>
                </section>
              )}
            </div>
            <div className="flex shrink-0 justify-end gap-3 border-t border-gray-200 px-6 py-4">
              <button onClick={() => setEditorOpen(false)} className="rounded border border-gray-300 px-4 py-2 text-gray-700 hover:bg-gray-50">取消</button>
              <button onClick={saveDraft} className="rounded bg-[#337AB7] px-4 py-2 font-medium text-white hover:bg-[#5695C4]">确定</button>
            </div>
          </div>
        </div>
      )}

      {/* 删除确认 */}
      {confirmDeleteId != null && (() => {
        const target = systems.find(system => system.id === confirmDeleteId);
        if (!target) return null;
        return (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/35 p-4">
            <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-2xl">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-bold text-gray-950">确认删除该业务系统？</h3>
                  <p className="mt-1 text-sm leading-6 text-gray-500">删除后客户端业务系统页将立即移除该系统。</p>
                </div>
                <button type="button" onClick={() => setConfirmDeleteId(null)} className="rounded p-1.5 text-gray-400 hover:bg-gray-100" title="关闭"><X size={18} /></button>
              </div>
              <div className="mt-5 rounded bg-gray-50 px-4 py-3 text-sm text-gray-700">
                <p><span className="text-gray-400">名称：</span>{target.name}</p>
                <p className="mt-2"><span className="text-gray-400">类别：</span>{businessSystemCategoryName(target.category)}</p>
              </div>
              <div className="mt-6 flex justify-end gap-3">
                <button type="button" onClick={() => setConfirmDeleteId(null)} className="rounded border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50">取消</button>
                <button type="button" onClick={executeDelete} className="rounded bg-[#337AB7] px-4 py-2 text-sm font-semibold text-white hover:bg-[#5695C4]">确认删除</button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 通过确认 */}
      {approveId != null && (() => {
        const target = systems.find(system => system.id === approveId);
        if (!target) return null;
        return (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/35 p-4">
            <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-2xl">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-bold text-gray-950">通过该业务系统申请？</h3>
                  <p className="mt-1 text-sm leading-6 text-gray-500">通过后系统将展示在客户端「工作门户 - 业务系统」页面，并向申请人推送一条 i吉祥 消息。</p>
                </div>
                <button type="button" onClick={() => setApproveId(null)} className="rounded p-1.5 text-gray-400 hover:bg-gray-100" title="关闭"><X size={18} /></button>
              </div>
              <div className="mt-5 rounded bg-gray-50 px-4 py-3 text-sm text-gray-700">
                <p><span className="text-gray-400">名称：</span>{target.name}</p>
                <p className="mt-2"><span className="text-gray-400">类别：</span>{businessSystemCategoryName(target.category)}</p>
                <p className="mt-2"><span className="text-gray-400">申请人：</span>{target.applicant || '—'}</p>
                <p className="mt-2"><span className="text-gray-400">提交时间：</span>{target.submittedAt || '—'}</p>
                <p className="mt-2"><span className="text-gray-400">审批人：</span>{BUSINESS_SYSTEM_ADMIN_NAME}</p>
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
      {rejectId != null && (() => {
        const target = systems.find(system => system.id === rejectId);
        if (!target) return null;
        return (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/35 p-4">
            <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-2xl">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-bold text-gray-950">驳回该业务系统申请</h3>
                  <p className="mt-1 text-sm leading-6 text-gray-500">驳回原因必填，申请人可在「业务系统 - 我的申请」中查看并据此修改后重新提交。</p>
                </div>
                <button type="button" onClick={() => { setRejectId(null); setRejectReason(''); }} className="rounded p-1.5 text-gray-400 hover:bg-gray-100" title="关闭"><X size={18} /></button>
              </div>
              <div className="mt-5 rounded bg-gray-50 px-4 py-3 text-sm text-gray-700">
                <p><span className="text-gray-400">名称：</span>{target.name}</p>
                <p className="mt-2"><span className="text-gray-400">申请人：</span>{target.applicant || '—'}</p>
              </div>
              <label className="mt-4 block text-sm text-gray-700">驳回原因<span className="text-red-500"> *</span>
                <textarea
                  value={rejectReason}
                  onChange={event => setRejectReason(event.target.value.slice(0, 100))}
                  rows={3}
                  maxLength={100}
                  placeholder="请说明驳回原因，例如：该系统尚未完成接入评审"
                  className="mt-1.5 w-full resize-none rounded border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#337AB7]"
                />
                <span className="mt-1 block text-right text-xs text-gray-400">{rejectReason.length} / 100</span>
              </label>
              <div className="mt-4 flex justify-end gap-3">
                <button type="button" onClick={() => { setRejectId(null); setRejectReason(''); }} className="rounded border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50">取消</button>
                <button type="button" onClick={confirmReject} disabled={!rejectReason.trim()} className="rounded bg-[#337AB7] px-4 py-2 text-sm font-semibold text-white hover:bg-[#5695C4] disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-400 disabled:hover:bg-gray-100">确认驳回</button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
