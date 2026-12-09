import { useEffect, useState } from 'react';
import { CheckCircle2, LayoutGrid, Plus, Search, X } from 'lucide-react';
import AdminPagination from './AdminPagination';
import AdminTabs from './AdminTabs';
import {
  addSpecificModuleEntry,
  approveFeatureEntryRequest,
  deleteSpecificModuleEntry,
  FEATURE_ENTRY_ADMIN_NAME,
  FEATURE_ENTRY_MODULES,
  FEATURE_ENTRY_STATUS_LABEL,
  getFeatureEntryRequests,
  rejectFeatureEntryRequest,
  subscribeFeatureEntryRequests,
  updateSpecificModuleEntry,
  type FeatureEntryApprovalStatus,
  type FeatureEntryModule,
  type FeatureEntryRequestRecord,
} from '../../data/featureEntryRequests';
import { CARD_ICON_ACCEPT_ATTR, isValidCardAddress, readCardIconAsDataUrl } from '../../utils/cardIcon';

/** 每页条数（规范 6.3：统一 10 条） */
const PAGE_SIZE = 10;

type FormDraft = {
  id: string | null;
  name: string;
  module: FeatureEntryModule;
  address: string;
  iconUrl: string;
  description: string;
  /** 只读展示：新增默认今天，编辑展示记录值 */
  publishDate: string;
  sort: string;
};

const emptyDraft = (): FormDraft => ({
  id: null,
  name: '',
  module: '首页-快捷入口模块',
  address: '',
  iconUrl: '',
  description: '',
  publishDate: '',
  sort: '',
});

const todayText = (): string => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** 状态列单一节点（规范 §6.4）：待审批 → 已上架（后台直建/审批通过）/ 待提交（驳回后待申请人重新提交），一枚徽标呈现 */
type SpecificModuleStatusNode = '待审批' | '待提交' | '已上架';

const statusTone: Record<SpecificModuleStatusNode, string> = {
  待审批: 'bg-amber-50 text-amber-600',
  待提交: 'bg-sky-50 text-sky-700',
  已上架: 'bg-emerald-50 text-emerald-700',
};

const statusNodeOf = (record: FeatureEntryRequestRecord): SpecificModuleStatusNode =>
  record.approvalStatus === 'pending' ? '待审批'
    : record.approvalStatus === 'rejected' ? '待提交'
      : '已上架';

/** 编辑弹框审批留痕的纯色文字配色 */
const approvalText: Record<FeatureEntryApprovalStatus, string> = {
  none: 'text-gray-400',
  pending: 'text-amber-600',
  approved: 'text-emerald-600',
  rejected: 'text-red-600',
};

/** 管理后台-业务系统管理：特定模块配置（目录增删改查 + 客户端「没有我想要的入口」申请审批） */
export default function SpecificModuleAdmin() {
  const [records, setRecords] = useState<FeatureEntryRequestRecord[]>(getFeatureEntryRequests);
  const [nameDraft, setNameDraft] = useState('');
  const [moduleDraft, setModuleDraft] = useState<'全部' | FeatureEntryModule>('全部');
  const [statusDraft, setStatusDraft] = useState<'全部' | SpecificModuleStatusNode>('全部');
  const [name, setName] = useState('');
  const [module, setModule] = useState<'全部' | FeatureEntryModule>('全部');
  const [status, setStatus] = useState<'全部' | SpecificModuleStatusNode>('全部');
  const [page, setPage] = useState(1);
  const [editorOpen, setEditorOpen] = useState(false);
  const [isCreate, setIsCreate] = useState(false);
  const [draft, setDraft] = useState<FormDraft>(emptyDraft);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [approveId, setApproveId] = useState<string | null>(null);
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [toast, setToast] = useState('');
  const [toastError, setToastError] = useState(false);

  useEffect(() => subscribeFeatureEntryRequests(() => setRecords(getFeatureEntryRequests())), []);

  const showToast = (message: string, isError = false) => {
    setToast(message);
    setToastError(isError);
    window.setTimeout(() => { setToast(''); setToastError(false); }, 2200);
  };

  const visibleRecords = records
    .filter(record => module === '全部' || record.module === module)
    .filter(record => status === '全部' || statusNodeOf(record) === status)
    .filter(record => {
      const kw = name.trim().toLowerCase();
      if (!kw) return true;
      return record.name.toLowerCase().includes(kw)
        || record.description.toLowerCase().includes(kw)
        || record.address.toLowerCase().includes(kw)
        || (record.applicant || '').toLowerCase().includes(kw);
    })
    // 待审批置顶，其余按排序值（不改写 sort）
    .sort((a, b) => {
      const rank = (record: FeatureEntryRequestRecord) => (record.approvalStatus === 'pending' ? 0 : 1);
      return rank(a) - rank(b) || a.sort - b.sort || a.seq - b.seq;
    });

  const totalPages = Math.max(1, Math.ceil(visibleRecords.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedRecords = visibleRecords.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  // 审批/删除后行数变化时夹紧页码，避免停在越界空页
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const applyFilters = () => {
    setName(nameDraft);
    setModule(moduleDraft);
    setStatus(statusDraft);
    setPage(1);
  };

  const resetFilters = () => {
    setNameDraft('');
    setModuleDraft('全部');
    setStatusDraft('全部');
    setName('');
    setModule('全部');
    setStatus('全部');
    setPage(1);
  };

  const openCreate = () => {
    setDraft({ ...emptyDraft(), publishDate: todayText() });
    setIsCreate(true);
    setEditorOpen(true);
    setPage(1);
  };

  const openEdit = (record: FeatureEntryRequestRecord) => {
    setDraft({
      id: record.id,
      name: record.name,
      module: record.module,
      address: record.address,
      iconUrl: record.iconUrl ?? '',
      description: record.description,
      publishDate: record.publishDate || '—',
      sort: String(record.sort),
    });
    setIsCreate(false);
    setEditorOpen(true);
  };

  const saveDraft = () => {
    if (!draft.name.trim()) { showToast('请填写名称', true); return; }
    if (!draft.address.trim()) { showToast('请填写地址', true); return; }
    if (!isValidCardAddress(draft.address)) { showToast('地址仅支持站内 /... 路径或合法 http/https 地址', true); return; }
    if (!draft.description.trim()) { showToast('请填写描述', true); return; }
    const sort = Number(draft.sort);
    if (!draft.sort.trim() || !Number.isInteger(sort) || sort < 0) { showToast('排序必须是不小于 0 的整数', true); return; }
    if (draft.id == null) {
      const result = addSpecificModuleEntry({
        name: draft.name,
        module: draft.module,
        address: draft.address,
        iconUrl: draft.iconUrl || undefined,
        description: draft.description,
        sort,
      });
      if (!result.ok) { showToast(result.error ?? '创建失败', true); return; }
      showToast('特定模块已创建，已上架到客户端可选功能列表');
    } else {
      updateSpecificModuleEntry(draft.id, {
        name: draft.name.trim(),
        module: draft.module,
        address: draft.address.trim(),
        iconUrl: draft.iconUrl || undefined,
        description: draft.description.trim(),
        sort,
      });
      showToast('特定模块已保存');
    }
    setEditorOpen(false);
  };

  const confirmApprove = () => {
    if (approveId == null) return;
    approveFeatureEntryRequest(approveId);
    setApproveId(null);
    showToast('已通过，功能入口已进入客户端「常用功能」可选功能列表');
  };

  const confirmReject = () => {
    if (rejectId == null) return;
    rejectFeatureEntryRequest(rejectId, rejectReason);
    setRejectId(null);
    setRejectReason('');
    showToast('已驳回，申请人可见原因');
  };

  const executeDelete = () => {
    if (confirmDeleteId == null) return;
    deleteSpecificModuleEntry(confirmDeleteId);
    setConfirmDeleteId(null);
    showToast('特定模块已删除');
  };

  /** 审批留痕区（编辑弹框末尾只读）：客户端申请记录展示 */
  const editingApproval = draft.id != null
    ? records.find(record => record.id === draft.id && record.approvalSource === 'client')
    : undefined;

  return (
    /* 页面骨架对齐后台列表管理基线（汇报管理-模板管理 Console 范式）：浅灰页底 + 多页签 + 白色页头（面包屑+筛选）+ 白色数据工作面 */
    <div data-requirement-id="admin-feature-entry-request" className="min-h-[calc(100vh-7rem)] w-full min-w-0 bg-[#eef1f5] pt-3 text-sm text-gray-800">
      {toast && (
        <div className={`fixed left-1/2 top-20 z-50 flex -translate-x-1/2 items-center gap-2 rounded px-4 py-2 text-sm text-white shadow-lg ${toastError ? 'bg-red-600' : 'bg-gray-900'}`}>
          <CheckCircle2 size={16} className={toastError ? 'text-red-100' : 'text-green-300'} />
          {toast}
        </div>
      )}
      <AdminTabs active="特定模块配置" />

      {/* 页面头部：面包屑 + 查询筛选区（规范 §2），列结构对齐生产「业务系统管理 - 特定模块配置」 */}
      <div className="bg-white px-8 py-4">
        <div className="mb-5 text-sm text-gray-500">
          首页 <span className="mx-2">/</span> 系统 <span className="mx-2">/</span> 业务系统管理 <span className="mx-2">/</span>
          <span className="text-gray-800">特定模块配置</span>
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
                placeholder="请输入应用名称"
                className="h-9 w-full rounded border border-gray-300 pl-9 pr-3 outline-none focus:border-[#337AB7]"
              />
            </div>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <span className="text-gray-700">所属模块</span>
            <select value={moduleDraft} onChange={event => setModuleDraft(event.target.value as '全部' | FeatureEntryModule)} className="h-9 rounded border border-gray-300 bg-white px-3 outline-none focus:border-[#337AB7]">
              <option value="全部">全部</option>
              {FEATURE_ENTRY_MODULES.map(item => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <span className="text-gray-700">状态</span>
            <select value={statusDraft} onChange={event => setStatusDraft(event.target.value as '全部' | SpecificModuleStatusNode)} className="h-9 rounded border border-gray-300 bg-white px-3 outline-none focus:border-[#337AB7]">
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
          </div>

          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[880px] border-collapse text-left">
              <thead>
                <tr className="bg-gray-50 text-gray-700">
                  <th className="w-[64px] whitespace-nowrap px-3 py-3 font-medium">编号</th>
                  <th className="whitespace-nowrap px-3 py-3 font-medium">名称</th>
                  <th className="w-[170px] whitespace-nowrap px-3 py-3 font-medium">所属模块</th>
                  <th className="w-[96px] whitespace-nowrap px-3 py-3 font-medium">状态</th>
                  <th className="w-[110px] whitespace-nowrap px-3 py-3 font-medium">发布日期</th>
                  <th className="w-[120px] whitespace-nowrap px-3 py-3 font-medium">更新人</th>
                  <th className="sticky right-0 w-[170px] whitespace-nowrap border-l border-gray-200 bg-gray-50 px-3 py-3 text-right font-medium">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {pagedRecords.map(record => {
                  const isPending = record.approvalStatus === 'pending';
                  const statusNode = statusNodeOf(record);
                  return (
                    <tr key={record.id} className="group hover:bg-blue-50/40">
                      <td className="whitespace-nowrap px-3 py-3 text-gray-500">{record.seq}</td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-3">
                          {record.iconUrl
                            ? <img src={record.iconUrl} alt={record.name} className="h-9 w-9 shrink-0 rounded-lg object-cover" />
                            : <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-400 text-white"><LayoutGrid size={16} /></div>}
                          <span className="truncate font-medium text-gray-900">{record.name}</span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-gray-600">{record.module}</td>
                      {/* 状态列单一节点（规范 §6.4）：一枚徽标呈现 待审批/待提交/已上架 */}
                      <td className="px-3 py-3">
                        <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-1 text-xs font-medium ${statusTone[statusNode]}`}>
                          {statusNode}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-gray-600">{record.publishDate || '—'}</td>
                      <td className="px-3 py-3 text-gray-600">
                        <div className="truncate" title={record.updatedBy || '—'}>{record.updatedBy || '—'}</div>
                        <div className="mt-0.5 truncate text-[11px] text-gray-400" title={record.updatedAt || record.submittedAt || ''}>
                          {record.approvalSource === 'client' ? (record.submittedAt || '—') : (record.updatedAt || '—')}
                        </div>
                      </td>
                      <td className="sticky right-0 border-l border-gray-100 bg-white px-3 py-3 text-right transition-colors group-hover:bg-blue-50/40">
                        <div className="flex items-center justify-end gap-3 whitespace-nowrap">
                          {/* §6.4/§4.3：不可执行的操作保留禁用占位，避免操作列左右跳动 */}
                          {isPending
                            ? <button onClick={() => setApproveId(record.id)} className="text-[#337AB7] hover:underline">通过</button>
                            : <span className="cursor-not-allowed text-gray-300" title={record.approvalStatus === 'rejected' ? '待提交，申请人重新提交后可审批' : '无需审批，已直接生效'}>通过</span>}
                          {isPending && <button onClick={() => { setRejectId(record.id); setRejectReason(''); }} className="text-[#337AB7] hover:underline">驳回</button>}
                          <button onClick={() => openEdit(record)} className="text-[#337AB7] hover:underline">编辑</button>
                          {!isPending && <button onClick={() => setConfirmDeleteId(record.id)} className="text-[#337AB7] hover:underline">删除</button>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {visibleRecords.length === 0 && (
                  <tr><td colSpan={7} className="px-3 py-10 text-center text-gray-400">暂无符合条件的特定模块</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <AdminPagination total={visibleRecords.length} page={currentPage} pageSize={PAGE_SIZE} onChange={setPage} />
        </div>
      </div>

      {/* 添加 / 编辑特定模块（表格式表单，同一弹框同一份字段清单，规范 §7；字段与生产「添加特定模块」一致：名称/所属模块/地址/图标/描述/排序） */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
          <div className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-6 py-4">
              <h3 className="text-lg font-semibold text-gray-900">{isCreate ? '添加特定模块' : '编辑特定模块'}</h3>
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
                <span className="bg-gray-50 px-4 py-3 text-right text-sm text-gray-700"><span className="text-red-500">* </span>所属模块</span>
                <div className="p-3">
                  <select
                    value={draft.module}
                    onChange={event => setDraft(prev => ({ ...prev, module: event.target.value as FeatureEntryModule }))}
                    className="h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm outline-none focus:border-[#337AB7]"
                  >
                    {FEATURE_ENTRY_MODULES.map(item => (
                      <option key={item} value={item}>{item}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-[128px_minmax(0,1fr)]">
                <span className="bg-gray-50 px-4 py-3 text-right text-sm text-gray-700"><span className="text-red-500">* </span>地址</span>
                <div className="p-3">
                  <input
                    value={draft.address}
                    onChange={event => setDraft(prev => ({ ...prev, address: event.target.value }))}
                    placeholder="请输入地址"
                    className="h-9 w-full rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-[#337AB7]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-[128px_minmax(0,1fr)]">
                <span className="bg-gray-50 px-4 py-3 text-right text-sm text-gray-700">图标</span>
                <div className="space-y-1.5 p-3">
                  {draft.iconUrl ? (
                    <div className="relative inline-block">
                      <img src={draft.iconUrl} alt="入口图标" className="h-16 w-16 rounded-lg border border-gray-200 object-cover" />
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
                  <p className="text-xs text-gray-400">建议尺寸40px*40px（PNG / JPEG / WebP）</p>
                </div>
              </div>
              <div className="grid grid-cols-[128px_minmax(0,1fr)]">
                <span className="bg-gray-50 px-4 py-3 text-right text-sm text-gray-700"><span className="text-red-500">* </span>描述</span>
                <div className="p-3">
                  <textarea
                    value={draft.description}
                    onChange={event => setDraft(prev => ({ ...prev, description: event.target.value }))}
                    rows={3}
                    placeholder="请输入描述"
                    className="w-full resize-none rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#337AB7]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-[128px_minmax(0,1fr)]">
                <span className="bg-gray-50 px-4 py-3 text-right text-sm text-gray-700"><span className="text-red-500">* </span>排序</span>
                <div className="p-3">
                  <input
                    type="number"
                    min={0}
                    value={draft.sort}
                    onChange={event => setDraft(prev => ({ ...prev, sort: event.target.value }))}
                    placeholder="请输入排序"
                    className="h-9 w-full rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-[#337AB7]"
                  />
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
                      <p><span className="text-gray-400">审批状态：</span><span className={approvalText[editingApproval.approvalStatus]}>{FEATURE_ENTRY_STATUS_LABEL[editingApproval.approvalStatus]}</span></p>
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
        const target = records.find(record => record.id === confirmDeleteId);
        if (!target) return null;
        return (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/35 p-4">
            <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-2xl">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-bold text-gray-950">确认删除该特定模块？</h3>
                  <p className="mt-1 text-sm leading-6 text-gray-500">删除后客户端「常用功能」可选功能列表将立即移除该入口。</p>
                </div>
                <button type="button" onClick={() => setConfirmDeleteId(null)} className="rounded p-1.5 text-gray-400 hover:bg-gray-100" title="关闭"><X size={18} /></button>
              </div>
              <div className="mt-5 rounded bg-gray-50 px-4 py-3 text-sm text-gray-700">
                <p><span className="text-gray-400">名称：</span>{target.name}</p>
                <p className="mt-2"><span className="text-gray-400">所属模块：</span>{target.module}</p>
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
        const target = records.find(record => record.id === approveId);
        if (!target) return null;
        return (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/35 p-4">
            <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-2xl">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-bold text-gray-950">通过该功能入口申请？</h3>
                  <p className="mt-1 text-sm leading-6 text-gray-500">通过后该功能入口将进入客户端「工作门户 - 常用功能」可选功能列表，并向申请人推送一条 i吉祥 消息。</p>
                </div>
                <button type="button" onClick={() => setApproveId(null)} className="rounded p-1.5 text-gray-400 hover:bg-gray-100" title="关闭"><X size={18} /></button>
              </div>
              <div className="mt-5 rounded bg-gray-50 px-4 py-3 text-sm text-gray-700">
                <p><span className="text-gray-400">名称：</span>{target.name}</p>
                <p className="mt-2"><span className="text-gray-400">所属模块：</span>{target.module}</p>
                <p className="mt-2"><span className="text-gray-400">申请人：</span>{target.applicant || '—'}</p>
                <p className="mt-2"><span className="text-gray-400">提交时间：</span>{target.submittedAt || '—'}</p>
                <p className="mt-2"><span className="text-gray-400">审批人：</span>{FEATURE_ENTRY_ADMIN_NAME}</p>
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
        const target = records.find(record => record.id === rejectId);
        if (!target) return null;
        return (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/35 p-4">
            <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-2xl">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-bold text-gray-950">驳回该功能入口申请</h3>
                  <p className="mt-1 text-sm leading-6 text-gray-500">驳回原因必填，申请人可在「工作门户 - 常用功能 → 我的申请」中查看并据此修改后重新提交。</p>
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
                  placeholder="请说明驳回原因，例如：该功能已有同类入口，建议直接使用"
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
