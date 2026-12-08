import { useEffect, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import AdminPagination from './AdminPagination';
import AdminTabs from './AdminTabs';
import {
  approveFeatureEntryRequest,
  FEATURE_ENTRY_ADMIN_NAME,
  FEATURE_ENTRY_REQUEST_TYPES,
  FEATURE_ENTRY_STATUS_LABEL,
  getFeatureEntryRequests,
  rejectFeatureEntryRequest,
  subscribeFeatureEntryRequests,
  type FeatureEntryRequestRecord,
  type FeatureEntryRequestType,
} from '../../data/featureEntryRequests';

/** 每页条数（规范 6.3：统一 10 条） */
const PAGE_SIZE = 10;

/** 审批状态徽标（单一节点，规范 §6.4） */
const statusBadge: Record<FeatureEntryRequestRecord['approvalStatus'], string> = {
  pending: 'bg-amber-50 text-amber-600',
  approved: 'bg-emerald-50 text-emerald-700',
  rejected: 'bg-red-50 text-red-600',
};

type StatusFilter = '全部' | '待审批' | '已通过' | '已驳回';

const statusFilterOf = (record: FeatureEntryRequestRecord): StatusFilter =>
  FEATURE_ENTRY_STATUS_LABEL[record.approvalStatus] as StatusFilter;

/** 管理后台-工作台：功能入口申请（审批工作门户-常用功能「没有我想要的功能入口」提交的申请） */
export default function FeatureEntryAdmin() {
  const [records, setRecords] = useState<FeatureEntryRequestRecord[]>(getFeatureEntryRequests);
  const [nameDraft, setNameDraft] = useState('');
  const [typeDraft, setTypeDraft] = useState<'全部' | FeatureEntryRequestType>('全部');
  const [statusDraft, setStatusDraft] = useState<StatusFilter>('全部');
  const [name, setName] = useState('');
  const [type, setType] = useState<'全部' | FeatureEntryRequestType>('全部');
  const [status, setStatus] = useState<StatusFilter>('全部');
  const [page, setPage] = useState(1);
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
    .filter(record => type === '全部' || record.entryType === type)
    .filter(record => status === '全部' || statusFilterOf(record) === status)
    .filter(record => {
      const kw = name.trim().toLowerCase();
      if (!kw) return true;
      return record.name.toLowerCase().includes(kw)
        || record.description.toLowerCase().includes(kw)
        || (record.applicant || '').toLowerCase().includes(kw);
    })
    // 待审批置顶，其余按提交时间倒序
    .sort((a, b) => {
      const rank = (record: FeatureEntryRequestRecord) => (record.approvalStatus === 'pending' ? 0 : 1);
      return rank(a) - rank(b) || b.submittedAt.localeCompare(a.submittedAt);
    });

  const totalPages = Math.max(1, Math.ceil(visibleRecords.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedRecords = visibleRecords.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  // 审批后行数变化时夹紧页码，避免停在越界空页
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const applyFilters = () => {
    setName(nameDraft);
    setType(typeDraft);
    setStatus(statusDraft);
    setPage(1);
  };

  const resetFilters = () => {
    setNameDraft('');
    setTypeDraft('全部');
    setStatusDraft('全部');
    setName('');
    setType('全部');
    setStatus('全部');
    setPage(1);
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

  const approving = approveId != null ? records.find(record => record.id === approveId) : undefined;
  const rejecting = rejectId != null ? records.find(record => record.id === rejectId) : undefined;

  return (
    /* 页面骨架对齐后台列表管理基线：浅灰页底 + 多页签 + 白色页头（面包屑+筛选）+ 白色数据工作面 */
    <div data-requirement-id="admin-feature-entry-request" className="min-h-[calc(100vh-7rem)] w-full min-w-0 bg-[#eef1f5] pt-3 text-sm text-gray-800">
      {toast && (
        <div className={`fixed left-1/2 top-20 z-50 flex -translate-x-1/2 items-center gap-2 rounded px-4 py-2 text-sm text-white shadow-lg ${toastError ? 'bg-red-600' : 'bg-gray-900'}`}>
          <CheckCircle2 size={16} className={toastError ? 'text-red-100' : 'text-green-300'} />
          {toast}
        </div>
      )}
      <AdminTabs active="功能入口申请" />

      {/* 页面头部：面包屑 + 查询筛选区（规范 §2） */}
      <div className="bg-white px-8 py-4">
        <div className="mb-5 text-sm text-gray-500">
          首页 <span className="mx-2">/</span> 系统 <span className="mx-2">/</span> 工作台 <span className="mx-2">/</span>
          <span className="text-gray-800">功能入口申请</span>
        </div>
        {/* 筛选区：标签 + 控件（规范 §3），草稿值 + 查询 + 重置（§3.3），不放记录计数（§6.6） */}
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm">
            <span className="text-gray-700">名称</span>
            <div className="relative w-64">
              <input
                value={nameDraft}
                onChange={event => setNameDraft(event.target.value)}
                onKeyDown={event => { if (event.key === 'Enter') applyFilters(); }}
                placeholder="请输入功能入口名称"
                className="h-9 w-full rounded border border-gray-300 px-3 outline-none focus:border-[#337AB7]"
              />
            </div>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <span className="text-gray-700">入口类型</span>
            <select value={typeDraft} onChange={event => setTypeDraft(event.target.value as '全部' | FeatureEntryRequestType)} className="h-9 rounded border border-gray-300 bg-white px-3 outline-none focus:border-[#337AB7]">
              <option value="全部">全部</option>
              {FEATURE_ENTRY_REQUEST_TYPES.map(item => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <span className="text-gray-700">状态</span>
            <select value={statusDraft} onChange={event => setStatusDraft(event.target.value as StatusFilter)} className="h-9 rounded border border-gray-300 bg-white px-3 outline-none focus:border-[#337AB7]">
              <option value="全部">全部</option>
              <option value="待审批">待审批</option>
              <option value="已通过">已通过</option>
              <option value="已驳回">已驳回</option>
            </select>
          </label>
          <div className="ml-auto flex gap-2">
            <button type="button" onClick={applyFilters} className="rounded bg-[#337AB7] px-5 py-2 font-medium text-white hover:bg-[#5695C4]">查询</button>
            <button type="button" onClick={resetFilters} className="rounded border border-gray-300 bg-white px-5 py-2 text-gray-700 hover:bg-gray-50">重置</button>
          </div>
        </div>
      </div>

      {/* 白色数据工作面：数据表格 + 分页（规范 §2；审批页不提供新增/删除） */}
      <div className="p-5">
        <div className="bg-white p-5">
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[1080px] border-collapse text-left">
              <thead>
                <tr className="bg-gray-50 text-gray-700">
                  <th className="whitespace-nowrap px-3 py-3 font-medium">功能入口名称</th>
                  <th className="w-[96px] whitespace-nowrap px-3 py-3 font-medium">入口类型</th>
                  <th className="w-[88px] whitespace-nowrap px-3 py-3 font-medium">所属领域</th>
                  <th className="whitespace-nowrap px-3 py-3 font-medium">功能描述</th>
                  <th className="w-[110px] whitespace-nowrap px-3 py-3 font-medium">申请人</th>
                  <th className="w-[150px] whitespace-nowrap px-3 py-3 font-medium">提交时间</th>
                  <th className="w-[96px] whitespace-nowrap px-3 py-3 font-medium">审批状态</th>
                  <th className="sticky right-0 w-[130px] whitespace-nowrap border-l border-gray-200 bg-gray-50 px-3 py-3 text-right font-medium">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {pagedRecords.map(record => {
                  const isPending = record.approvalStatus === 'pending';
                  return (
                    <tr key={record.id} className="group hover:bg-blue-50/40">
                      <td className="px-3 py-3">
                        <span className="font-medium text-gray-900">{record.name}</span>
                        {record.description && (
                          <div className="mt-0.5 max-w-[280px] truncate text-xs text-gray-400" title={record.description}>{record.description}</div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-gray-600">{record.entryType}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-gray-600">{record.domain}</td>
                      <td className="px-3 py-3 text-gray-500">
                        <div className="max-w-[260px] truncate" title={record.description}>{record.description || '—'}</div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-gray-600">{record.applicant || '—'}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-gray-600">{record.submittedAt}</td>
                      <td className="px-3 py-3">
                        <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-1 text-xs font-medium ${statusBadge[record.approvalStatus]}`}>
                          {FEATURE_ENTRY_STATUS_LABEL[record.approvalStatus]}
                        </span>
                        {record.approvalStatus === 'rejected' && record.rejectReason && (
                          <div className="mt-0.5 max-w-[140px] truncate text-[11px] text-red-500" title={record.rejectReason}>{record.rejectReason}</div>
                        )}
                      </td>
                      <td className="sticky right-0 border-l border-gray-100 bg-white px-3 py-3 text-right transition-colors group-hover:bg-blue-50/40">
                        {isPending ? (
                          <div className="flex items-center justify-end gap-3 whitespace-nowrap">
                            <button onClick={() => setApproveId(record.id)} className="text-[#337AB7] hover:underline">通过</button>
                            <button onClick={() => { setRejectId(record.id); setRejectReason(''); }} className="text-[#337AB7] hover:underline">驳回</button>
                          </div>
                        ) : (
                          <span className="whitespace-nowrap text-xs text-gray-300">
                            {record.approvalStatus === 'rejected' ? '待申请人重新提交' : '无需审批，已生效'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {visibleRecords.length === 0 && (
                  <tr><td colSpan={8} className="px-3 py-10 text-center text-gray-400">暂无符合条件的申请</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <AdminPagination total={visibleRecords.length} page={currentPage} pageSize={PAGE_SIZE} onChange={setPage} />
        </div>
      </div>

      {/* 通过确认 */}
      {approving && (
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
              <p><span className="text-gray-400">名称：</span>{approving.name}</p>
              <p className="mt-2"><span className="text-gray-400">入口类型：</span>{approving.entryType} · <span className="text-gray-400">所属领域：</span>{approving.domain}</p>
              <p className="mt-2"><span className="text-gray-400">申请人：</span>{approving.applicant || '—'}</p>
              <p className="mt-2"><span className="text-gray-400">提交时间：</span>{approving.submittedAt}</p>
              <p className="mt-2"><span className="text-gray-400">审批人：</span>{FEATURE_ENTRY_ADMIN_NAME}</p>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={() => setApproveId(null)} className="rounded border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50">取消</button>
              <button type="button" onClick={confirmApprove} className="rounded bg-[#337AB7] px-4 py-2 text-sm font-semibold text-white hover:bg-[#5695C4] active:bg-[#215991]">确认通过</button>
            </div>
          </div>
        </div>
      )}

      {/* 驳回（原因必填，客户端可见） */}
      {rejecting && (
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
              <p><span className="text-gray-400">名称：</span>{rejecting.name}</p>
              <p className="mt-2"><span className="text-gray-400">申请人：</span>{rejecting.applicant || '—'}</p>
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
      )}
    </div>
  );
}
