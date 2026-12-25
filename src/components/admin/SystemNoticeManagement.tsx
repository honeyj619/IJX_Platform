import { useEffect, useMemo, useRef, useState } from 'react';
import { Bold, Italic, Link2, List, Paperclip, Plus, Underline, X } from 'lucide-react';
import AdminTabs from './AdminTabs';
import AdminPagination from './AdminPagination';
import ContactPicker, { type ContactSelection } from '../ContactPicker';

type NoticeLocation = '系统公告' | '公寓公告' | 'i吉祥IM';
type NoticeStatus = '草稿' | '进行中' | '已结束';
type NoticeDetailType = '链接' | '富文本' | '附件';

interface NoticeItem {
  id: string;
  title: string;
  location: NoticeLocation;
  status: NoticeStatus;
  /** 时效（i吉祥IM 无时效，为 null） */
  validity: { start: string; end: string } | null;
  /** 发送时间（仅 i吉祥IM 必填） */
  sendTime: string | null;
  detailType: NoticeDetailType;
  url: string;
  htmlContent: string;
  attachment: { name: string; size: number } | null;
  scope: ContactSelection[];
  updatedAt: string;
}

/** 演示数据：对齐生产「系统公告管理」列表 */
const initialNotices: NoticeItem[] = [
  { id: 'sn-01', title: '关于吉祥门户外访问异常的处理公告', location: '系统公告', status: '已结束', validity: { start: '2026-11-27', end: '2026-11-30' }, sendTime: null, detailType: '富文本', url: '', htmlContent: '<p>门户外访问异常已恢复，如仍有问题请联系 IT 服务台。</p>', attachment: null, scope: [], updatedAt: '2026-11-27 10:00:12' },
  { id: 'sn-02', title: '关于 5、7 号公寓楼停水停电的通知', location: '公寓公告', status: '已结束', validity: { start: '2026-11-17', end: '2026-11-24' }, sendTime: null, detailType: '富文本', url: '', htmlContent: '<p>11 月 20 日 9:00-18:00 公寓楼水电检修，请提前做好准备。</p>', attachment: null, scope: [], updatedAt: '2026-11-17 08:35:04' },
  { id: 'sn-03', title: '关于吉祥App、吉祥门户系统升级的通知', location: '系统公告', status: '草稿', validity: null, sendTime: null, detailType: '附件', url: '', htmlContent: '', attachment: { name: '系统升级说明.pdf', size: 826312 }, scope: [], updatedAt: '2026-11-03 17:23:00' },
  { id: 'sn-04', title: '关于2026年国庆假期安全防范的通知', location: '公寓公告', status: '已结束', validity: { start: '2026-09-30', end: '2026-10-08' }, sendTime: null, detailType: '富文本', url: '', htmlContent: '<p>假期期间注意宿舍安全，离校前关闭电源门窗。</p>', attachment: null, scope: [], updatedAt: '2026-09-30 10:27:03' },
  { id: 'sn-05', title: '20周年庆员工积分兑换通知', location: '系统公告', status: '草稿', validity: null, sendTime: null, detailType: '链接', url: 'https://milestone.juneyaoair.com', htmlContent: '', attachment: null, scope: [], updatedAt: '2026-09-20 20:37:07' },
  { id: 'sn-06', title: '关于 iOS 27 用户更新新版i吉祥IM的通知', location: 'i吉祥IM', status: '草稿', validity: null, sendTime: '2026-09-19 18:00', detailType: '富文本', url: '', htmlContent: '<p>i吉祥 IM 新版已发布，iOS 27 用户请于本周内完成更新。</p>', attachment: null, scope: [], updatedAt: '2026-09-19 15:21:37' },
  { id: 'sn-07', title: '关于公寓强电维保入户作业安全提示的公告', location: '公寓公告', status: '已结束', validity: { start: '2026-09-02', end: '2026-09-20' }, sendTime: null, detailType: '富文本', url: '', htmlContent: '<p>维保作业期间请配合工作人员安排，注意用电安全。</p>', attachment: null, scope: [], updatedAt: '2026-09-02 13:29:25' },
  { id: 'sn-08', title: '关于公寓弱电电路保养检测工作的公告', location: '公寓公告', status: '已结束', validity: { start: '2026-09-02', end: '2026-09-20' }, sendTime: null, detailType: '附件', url: '', htmlContent: '', attachment: { name: '弱电保养检测安排.xlsx', size: 204511 }, scope: [], updatedAt: '2026-09-02 13:27:39' },
  { id: 'sn-09', title: '关于台风“沙德尔”安全防范的通知', location: '公寓公告', status: '已结束', validity: { start: '2026-08-27', end: '2026-08-30' }, sendTime: null, detailType: '富文本', url: '', htmlContent: '<p>台风期间减少外出，注意高空坠物与积水路段。</p>', attachment: null, scope: [], updatedAt: '2026-08-27 14:04:15' },
  { id: 'sn-10', title: '关于台风“白海豚”安全防范的通知', location: '公寓公告', status: '已结束', validity: { start: '2026-08-07', end: '2026-08-12' }, sendTime: null, detailType: '富文本', url: '', htmlContent: '<p>请及时收拾阳台物品，远离临时搭建物。</p>', attachment: null, scope: [], updatedAt: '2026-08-07 13:38:49' },
  { id: 'sn-11', title: '关于台风“巴威”安全防范的通知', location: 'i吉祥IM', status: '已结束', validity: null, sendTime: '2026-07-10 09:00', detailType: '富文本', url: '', htmlContent: '<p>台风“巴威”影响期间请注意出行安全，关注航班动态。</p>', attachment: null, scope: [], updatedAt: '2026-07-10 13:44:04' },
  { id: 'sn-12', title: '关于2026年端午假期安全防范的通知', location: '公寓公告', status: '已结束', validity: { start: '2026-06-18', end: '2026-06-21' }, sendTime: null, detailType: '富文本', url: '', htmlContent: '<p>假期注意饮食卫生与交通安全，理性消费。</p>', attachment: null, scope: [], updatedAt: '2026-06-18 09:50:36' },
];

const noticeLocationOptions: NoticeLocation[] = ['系统公告', '公寓公告', 'i吉祥IM'];
const noticeStatusOptions: NoticeStatus[] = ['草稿', '进行中', '已结束'];
const detailTypeOptions: NoticeDetailType[] = ['链接', '富文本', '附件'];

function formatNow(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

function formatValidity(validity: { start: string; end: string } | null): string {
  if (!validity) return '-';
  return `${validity.start} 00:00:00 - ${validity.end} 23:59:59`;
}

function statusAfterPublish(item: { location: NoticeLocation; validity: { start: string; end: string } | null; sendTime: string | null }): NoticeStatus {
  const now = new Date();
  if (item.location === 'i吉祥IM') return '进行中';
  if (item.validity) {
    return new Date(`${item.validity.end}T23:59:59`) >= now ? '进行中' : '已结束';
  }
  return '进行中';
}

interface NoticeDraft {
  location: NoticeLocation | '';
  title: string;
  detailType: NoticeDetailType;
  url: string;
  htmlContent: string;
  attachment: { name: string; size: number } | null;
  scope: ContactSelection[];
  validity: { start: string; end: string };
  sendTime: string;
}

const emptyNoticeDraft: NoticeDraft = {
  location: '',
  title: '',
  detailType: '富文本',
  url: '',
  htmlContent: '',
  attachment: null,
  scope: [],
  validity: { start: '', end: '' },
  sendTime: '',
};

interface FormTarget {
  mode: 'create' | 'edit';
  item?: NoticeItem;
}

/** 管理后台 · 内容管理 · 系统公告管理（位置含 i吉祥IM：必填发送时间且不展示时效） */
export default function SystemNoticeManagement() {
  const [items, setItems] = useState<NoticeItem[]>(initialNotices);
  const [draftFilters, setDraftFilters] = useState({ title: '', status: '', location: '' });
  const [filters, setFilters] = useState({ title: '', status: '', location: '' });
  const [page, setPage] = useState(1);
  const pageSize = 12;

  const [formTarget, setFormTarget] = useState<FormTarget | null>(null);
  const [formDraft, setFormDraft] = useState<NoticeDraft>(emptyNoticeDraft);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [detailItem, setDetailItem] = useState<NoticeItem | null>(null);
  const [confirmAction, setConfirmAction] = useState<{ kind: 'delete' | 'publish' | 'send'; item: NoticeItem } | null>(null);
  const [toast, setToast] = useState('');
  const toastTimerRef = useRef<number | null>(null);
  const editorRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isIm = formDraft.location === 'i吉祥IM';

  const filteredItems = useMemo(() => items.filter(item => {
    if (filters.title && !item.title.includes(filters.title.trim())) return false;
    if (filters.status && item.status !== filters.status) return false;
    if (filters.location && item.location !== filters.location) return false;
    return true;
  }), [items, filters]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedItems = filteredItems.slice((safePage - 1) * pageSize, safePage * pageSize);

  const showToast = (message: string) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast(message);
    toastTimerRef.current = window.setTimeout(() => setToast(''), 2600);
  };

  const applyFilters = () => {
    setFilters(draftFilters);
    setPage(1);
  };

  const resetFilters = () => {
    setDraftFilters({ title: '', status: '', location: '' });
    setFilters({ title: '', status: '', location: '' });
    setPage(1);
  };

  const openCreate = () => {
    setFormDraft(emptyNoticeDraft);
    setFormErrors({});
    setFormTarget({ mode: 'create' });
  };

  const openEdit = (item: NoticeItem) => {
    setFormDraft({
      location: item.location,
      title: item.title,
      detailType: item.detailType,
      url: item.url,
      htmlContent: item.htmlContent,
      attachment: item.attachment,
      scope: item.scope,
      validity: item.validity ?? { start: '', end: '' },
      sendTime: item.sendTime ?? '',
    });
    setFormErrors({});
    setFormTarget({ mode: 'edit', item });
  };

  const closeForm = () => {
    setFormTarget(null);
    setFormErrors({});
  };

  // 编辑富文本公告时回填内容
  useEffect(() => {
    if (formTarget && formDraft.detailType === '富文本' && editorRef.current) {
      editorRef.current.innerHTML = formDraft.htmlContent;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formTarget]);

  const execEditorCommand = (command: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, value);
  };

  const validateDraft = (): boolean => {
    const errors: Record<string, string> = {};
    if (!formDraft.location) errors.location = '请选择位置';
    if (!formDraft.title.trim()) errors.title = '请输入标题';
    if (formDraft.detailType === '链接' && !formDraft.url.trim()) errors.url = '请输入链接地址';
    if (formDraft.detailType === '富文本' && !editorRef.current?.innerText.trim()) errors.content = '请输入公告内容';
    if (formDraft.detailType === '附件' && !formDraft.attachment) errors.content = '请选择附件';
    if (isIm) {
      if (!formDraft.sendTime) errors.sendTime = '位置为 i吉祥IM 时必须选择发送时间';
    } else {
      if (!formDraft.validity.start || !formDraft.validity.end) errors.validity = '请选择时效（开始与结束日期）';
      else if (formDraft.validity.end < formDraft.validity.start) errors.validity = '结束日期不能早于开始日期';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const buildItemFromDraft = (base: NoticeItem | undefined): NoticeItem => ({
    id: base?.id ?? `sn-${String(Date.now()).slice(-8)}`,
    title: formDraft.title.trim(),
    location: formDraft.location as NoticeLocation,
    status: base?.status === '草稿' ? base.status : (base?.status ?? '草稿'),
    validity: isIm ? null : { start: formDraft.validity.start, end: formDraft.validity.end },
    sendTime: isIm ? formDraft.sendTime : null,
    detailType: formDraft.detailType,
    url: formDraft.url,
    htmlContent: formDraft.detailType === '富文本' ? (editorRef.current?.innerHTML ?? formDraft.htmlContent) : '',
    attachment: formDraft.detailType === '附件' ? formDraft.attachment : null,
    scope: formDraft.scope,
    updatedAt: formatNow(),
  });

  const saveNotice = (asDraft: boolean) => {
    if (!formTarget) return;
    if (!asDraft && !validateDraft()) return;
    const base = formTarget.item;
    const saved: NoticeItem = {
      ...buildItemFromDraft(base),
      status: asDraft ? '草稿' : statusAfterPublish({
        location: formDraft.location as NoticeLocation,
        validity: isIm ? null : formDraft.validity,
        sendTime: isIm ? formDraft.sendTime : null,
      }),
    };
    setItems(current => base
      ? current.map(entry => (entry.id === base.id ? saved : entry))
      : [saved, ...current]);
    setPage(1);
    closeForm();
    showToast(asDraft
      ? `公告「${saved.title}」已保存为草稿`
      : `公告「${saved.title}」已${saved.location === 'i吉祥IM' ? `发布，将于 ${saved.sendTime} 推送至 i吉祥IM` : '发布'}`);
  };

  const runConfirmAction = () => {
    if (!confirmAction) return;
    const { kind, item } = confirmAction;
    setConfirmAction(null);
    if (kind === 'delete') {
      setItems(current => current.filter(entry => entry.id !== item.id));
      showToast(`公告「${item.title}」已删除`);
    } else if (kind === 'publish') {
      const nextStatus = statusAfterPublish(item);
      setItems(current => current.map(entry => (entry.id === item.id
        ? { ...entry, status: nextStatus, updatedAt: formatNow() }
        : entry)));
      showToast(`公告「${item.title}」已发布`);
    } else {
      showToast(`公告「${item.title}」已发送企微消息（原型模拟）`);
    }
  };

  const scopeSummary = formDraft.scope.length > 0
    ? formDraft.scope.map(selection => selection.name).join('、')
    : '未选择时默认全员可见';

  const detailTypeContent = (item: NoticeItem) => {
    if (item.detailType === '链接') return item.url;
    if (item.detailType === '附件') return item.attachment ? `${item.attachment.name}（${(item.attachment.size / 1024).toFixed(1)} KB）` : '-';
    return item.htmlContent || '-';
  };

/** 日期字段：展示固定 yyyy-MM-dd（两位日 dd），点击唤起原生日历，避免浏览器本地化成「年/月/日」 */
function DateField({ value, placeholder, onChange, invalid }: {
  value: string;
  placeholder: string;
  onChange: (next: string) => void;
  invalid: boolean;
}) {
  const hiddenRef = useRef<HTMLInputElement | null>(null);
  return (
    <div className="relative">
      <input
        type="text"
        readOnly
        value={value}
        placeholder={placeholder}
        onClick={() => {
          const picker = hiddenRef.current;
          if (!picker) return;
          if (typeof picker.showPicker === 'function') picker.showPicker();
          else picker.click();
        }}
        className={`h-9 w-44 cursor-pointer rounded border px-3 outline-none focus:border-[#337AB7] ${invalid ? 'border-red-400' : 'border-gray-300'}`}
      />
      <input
        ref={hiddenRef}
        type="date"
        tabIndex={-1}
        value={value}
        onChange={event => onChange(event.target.value)}
        className="absolute left-0 top-0 h-0 w-0 border-0 bg-transparent p-0 opacity-0"
      />
    </div>
  );
}

  return (
    <div className="min-h-[calc(100vh-7rem)] w-full min-w-0 bg-[#eef1f5] pt-3 text-sm text-gray-800">
      <AdminTabs active="系统公告管理" />

      <div className="bg-white px-8 py-4">
        <div className="mb-5 text-sm text-gray-500">
          首页 <span className="mx-2">/</span> 内容管理 <span className="mx-2">/</span>
          <span className="text-gray-800">系统公告管理</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <label className="flex items-center gap-2 text-sm">
            <span className="w-16 text-right text-gray-700">标题</span>
            <input
              value={draftFilters.title}
              onChange={event => setDraftFilters(current => ({ ...current, title: event.target.value }))}
              onKeyDown={event => { if (event.key === 'Enter') applyFilters(); }}
              placeholder="请输入标题"
              className="h-9 w-56 rounded border border-gray-300 px-3 outline-none focus:border-[#337AB7]"
            />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <span className="w-16 text-right text-gray-700">状态</span>
            <select
              value={draftFilters.status}
              onChange={event => setDraftFilters(current => ({ ...current, status: event.target.value }))}
              className="h-9 w-44 rounded border border-gray-300 bg-white px-3 outline-none focus:border-[#337AB7]"
            >
              <option value="">请选择状态</option>
              {noticeStatusOptions.map(option => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <span className="w-16 text-right text-gray-700">位置</span>
            <select
              value={draftFilters.location}
              onChange={event => setDraftFilters(current => ({ ...current, location: event.target.value }))}
              className="h-9 w-44 rounded border border-gray-300 bg-white px-3 outline-none focus:border-[#337AB7]"
            >
              <option value="">请选择位置</option>
              {noticeLocationOptions.map(option => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          </label>
          <div className="flex items-center gap-3">
            <button onClick={applyFilters} className="h-9 rounded bg-[#337AB7] px-5 font-medium text-white hover:bg-[#5695C4]">查询</button>
            <button onClick={resetFilters} className="h-9 rounded border border-gray-300 bg-white px-5 text-gray-700 hover:bg-gray-50">重置</button>
          </div>
        </div>
      </div>

      <div className="p-5">
        <div className="bg-white p-5">
          <button onClick={openCreate} className="mb-4 inline-flex items-center gap-1.5 rounded bg-[#337AB7] px-4 py-2 font-medium text-white hover:bg-[#5695C4]">
            <Plus size={15} />
            添加
          </button>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] border-collapse text-left">
              <thead>
                <tr className="bg-gray-50 text-gray-700">
                  <th className="px-3 py-3 font-medium">公告标题</th>
                  <th className="px-3 py-3 font-medium">位置</th>
                  <th className="px-3 py-3 font-medium">状态</th>
                  <th className="px-3 py-3 font-medium">时效</th>
                  <th className="px-3 py-3 font-medium">更新时间</th>
                  <th className="px-3 py-3 font-medium">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {pagedItems.map(item => (
                  <tr key={item.id} className="hover:bg-blue-50/40">
                    <td className="px-3 py-3 text-gray-900">{item.title}</td>
                    <td className="px-3 py-3 whitespace-nowrap">{item.location}</td>
                    <td className="px-3 py-3 whitespace-nowrap">{item.status}</td>
                    <td className="px-3 py-3 whitespace-nowrap">{formatValidity(item.validity)}</td>
                    <td className="px-3 py-3 whitespace-nowrap">{item.updatedAt}</td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <button onClick={() => setDetailItem(item)} className="mr-3 text-[#337AB7] hover:underline">详情</button>
                      <button onClick={() => openEdit(item)} className="mr-3 text-[#337AB7] hover:underline">编辑</button>
                      {item.status === '草稿' ? (
                        <>
                          <button onClick={() => setConfirmAction({ kind: 'delete', item })} className="mr-3 text-gray-700 hover:underline">删除</button>
                          <button onClick={() => setConfirmAction({ kind: 'publish', item })} className="text-[#337AB7] hover:underline">发布</button>
                        </>
                      ) : (
                        <>
                          <button disabled title="已发布公告不可删除" className="mr-3 cursor-not-allowed text-gray-300">删除</button>
                          <button onClick={() => setConfirmAction({ kind: 'send', item })} className="text-[#337AB7] hover:underline">发送企微消息</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
                {pagedItems.length === 0 && (
                  <tr>
                    <td className="px-3 py-10 text-center text-gray-400" colSpan={6}>暂无系统公告数据</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <AdminPagination
            total={filteredItems.length}
            page={safePage}
            pageSize={pageSize}
            onChange={setPage}
          />
        </div>
      </div>

      {formTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/30" onClick={closeForm} />
          <div className="relative flex max-h-[85vh] w-[680px] max-w-[calc(100vw-32px)] flex-col bg-white shadow-xl">
            <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-6 py-4">
              <span className="text-base font-semibold text-gray-900">{formTarget.mode === 'create' ? '新增' : '编辑'}</span>
              <button onClick={closeForm} aria-label="关闭" className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
            </div>
            <div className="overflow-y-auto px-6 py-2">
              <div className="flex items-stretch border-b border-gray-100">
                <div className="flex w-32 shrink-0 items-center justify-end gap-0.5 bg-gray-50 px-3 py-3 text-gray-700">
                  <span className="text-red-500">*</span><span>位置</span>
                </div>
                <div className="min-w-0 flex-1 px-3 py-2.5">
                  <select
                    value={formDraft.location}
                    onChange={event => setFormDraft(current => ({ ...current, location: event.target.value as NoticeDraft['location'] }))}
                    className={`h-9 w-full max-w-[360px] rounded border bg-white px-3 outline-none focus:border-[#337AB7] ${formErrors.location ? 'border-red-400' : 'border-gray-300'}`}
                  >
                    <option value="" disabled>请选择位置</option>
                    {noticeLocationOptions.map(option => (
                      <option key={option} value={option}>{option}</option>
                    ))}
                  </select>
                  {formErrors.location && <div className="mt-1 text-xs text-red-500">{formErrors.location}</div>}
                </div>
              </div>

              <div className="flex items-stretch border-b border-gray-100">
                <div className="flex w-32 shrink-0 items-center justify-end gap-0.5 bg-gray-50 px-3 py-3 text-gray-700">
                  <span className="text-red-500">*</span><span>标题</span>
                </div>
                <div className="min-w-0 flex-1 px-3 py-2.5">
                  <input
                    value={formDraft.title}
                    onChange={event => setFormDraft(current => ({ ...current, title: event.target.value }))}
                    placeholder={isIm ? '对应推送消息标题' : '请输入公告标题'}
                    className={`h-9 w-full rounded border px-3 outline-none focus:border-[#337AB7] ${formErrors.title ? 'border-red-400' : 'border-gray-300'}`}
                  />
                  {formErrors.title && <div className="mt-1 text-xs text-red-500">{formErrors.title}</div>}
                </div>
              </div>

              <div className="flex items-stretch border-b border-gray-100">
                <div className="flex w-32 shrink-0 items-center justify-end gap-0.5 bg-gray-50 px-3 py-3 text-gray-700">
                  <span className="text-red-500">*</span><span>详细类型</span>
                </div>
                <div className="min-w-0 flex-1 px-3 py-2.5">
                  <div className="inline-flex overflow-hidden rounded border border-gray-300">
                    {detailTypeOptions.map(option => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setFormDraft(current => ({ ...current, detailType: option }))}
                        className={`px-4 py-1.5 text-sm transition-colors ${
                          formDraft.detailType === option
                            ? 'bg-[#337AB7] text-white'
                            : 'bg-white text-gray-700 hover:bg-gray-50'
                        }`}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                  {isIm && <div className="mt-1.5 text-xs text-gray-500">对应推送消息内容，以富文本形式展示</div>}
                  <div className="mt-2">
                    {formDraft.detailType === '链接' && (
                      <div>
                        <input
                          value={formDraft.url}
                          onChange={event => setFormDraft(current => ({ ...current, url: event.target.value }))}
                          placeholder="请输入链接地址"
                          className={`h-9 w-full rounded border px-3 outline-none focus:border-[#337AB7] ${formErrors.url ? 'border-red-400' : 'border-gray-300'}`}
                        />
                        {formErrors.url && <div className="mt-1 text-xs text-red-500">{formErrors.url}</div>}
                      </div>
                    )}
                    {formDraft.detailType === '富文本' && (
                      <div>
                        <div className="flex items-center gap-1 rounded-t border border-b-0 border-gray-300 bg-gray-50 px-2 py-1">
                          {[
                            { icon: <Bold size={14} />, command: 'bold', label: '加粗' },
                            { icon: <Italic size={14} />, command: 'italic', label: '斜体' },
                            { icon: <Underline size={14} />, command: 'underline', label: '下划线' },
                            { icon: <List size={14} />, command: 'insertUnorderedList', label: '无序列表' },
                          ].map(tool => (
                            <button
                              key={tool.command}
                              type="button"
                              title={tool.label}
                              onMouseDown={event => { event.preventDefault(); execEditorCommand(tool.command); }}
                              className="rounded p-1.5 text-gray-600 hover:bg-gray-200 hover:text-gray-900"
                            >
                              {tool.icon}
                            </button>
                          ))}
                          <button
                            type="button"
                            title="插入链接"
                            onMouseDown={event => {
                              event.preventDefault();
                              const url = window.prompt('请输入链接地址', 'https://');
                              if (url) execEditorCommand('createLink', url);
                            }}
                            className="rounded p-1.5 text-gray-600 hover:bg-gray-200 hover:text-gray-900"
                          >
                            <Link2 size={14} />
                          </button>
                        </div>
                        <div
                          ref={editorRef}
                          contentEditable
                          suppressContentEditableWarning
                          data-placeholder="请输入公告内容，支持富文本编辑"
                          className="min-h-[140px] w-full rounded-b border border-gray-300 p-3 text-sm leading-6 outline-none focus:border-[#337AB7] [&:empty]:before:text-gray-400 [&:empty]:before:content-[attr(data-placeholder)]"
                        />
                        {formErrors.content && <div className="mt-1 text-xs text-red-500">{formErrors.content}</div>}
                      </div>
                    )}
                    {formDraft.detailType === '附件' && (
                      <div>
                        <input
                          ref={fileInputRef}
                          type="file"
                          className="hidden"
                          onChange={event => {
                            const file = event.target.files?.[0];
                            if (file) {
                              setFormDraft(current => ({ ...current, attachment: { name: file.name, size: file.size } }));
                              setFormErrors(current => { const next = { ...current }; delete next.content; return next; });
                            }
                            event.target.value = '';
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 rounded border border-gray-300 bg-white px-4 py-2 text-gray-700 hover:bg-gray-50"
                        >
                          <Paperclip size={14} />
                          选择附件
                        </button>
                        {formDraft.attachment && (
                          <div className="mt-2 text-sm text-gray-700">
                            {formDraft.attachment.name}（{(formDraft.attachment.size / 1024).toFixed(1)} KB）
                          </div>
                        )}
                        {formErrors.content && <div className="mt-1 text-xs text-red-500">{formErrors.content}</div>}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-stretch border-b border-gray-100">
                <div className="flex w-32 shrink-0 items-center justify-end bg-gray-50 px-3 py-3 text-gray-700">可见范围</div>
                <div className="min-w-0 flex-1 px-3 py-2.5">
                  <ContactPicker
                    selections={formDraft.scope}
                    onSelectionsChange={next => setFormDraft(current => ({ ...current, scope: next }))}
                    tabs={['directory', 'user-groups']}
                    allowedKinds={['person', 'department', 'user-group']}
                    defaultTab="directory"
                    placeholder="请选择可见范围"
                  />
                  <div className="mt-1.5 line-clamp-2 text-xs text-gray-500" title={scopeSummary}>{scopeSummary}</div>
                </div>
              </div>

              {!isIm && (
                <div className="flex items-stretch border-b border-gray-100">
                  <div className="flex w-32 shrink-0 items-center justify-end gap-0.5 bg-gray-50 px-3 py-3 text-gray-700">
                    <span className="text-red-500" data-requirement-id="custom-20261225-001">*</span><span>时效</span>
                  </div>
                  <div className="min-w-0 flex-1 px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <DateField
                        value={formDraft.validity.start}
                        placeholder="开始日期"
                        invalid={Boolean(formErrors.validity)}
                        onChange={next => setFormDraft(current => ({ ...current, validity: { ...current.validity, start: next } }))}
                      />
                      <span className="text-gray-400">-</span>
                      <DateField
                        value={formDraft.validity.end}
                        placeholder="结束日期"
                        invalid={Boolean(formErrors.validity)}
                        onChange={next => setFormDraft(current => ({ ...current, validity: { ...current.validity, end: next } }))}
                      />
                    </div>
                    {formErrors.validity && <div className="mt-1 text-xs text-red-500">{formErrors.validity}</div>}
                  </div>
                </div>
              )}

              {isIm && (
                <div className="flex items-stretch">
                  <div className="flex w-32 shrink-0 items-center justify-end gap-0.5 bg-gray-50 px-3 py-3 text-gray-700">
                    <span className="text-red-500">*</span><span>发送时间</span>
                  </div>
                  <div className="min-w-0 flex-1 px-3 py-2.5">
                    <input
                      type="datetime-local"
                      value={formDraft.sendTime}
                      onChange={event => setFormDraft(current => ({ ...current, sendTime: event.target.value }))}
                      className={`h-9 w-64 rounded border px-3 outline-none focus:border-[#337AB7] ${formErrors.sendTime ? 'border-red-400' : 'border-gray-300'}`}
                    />
                    {formErrors.sendTime && <div className="mt-1 text-xs text-red-500">{formErrors.sendTime}</div>}
                  </div>
                </div>
              )}
            </div>
            <div className="flex shrink-0 justify-end gap-3 border-t border-gray-100 px-6 py-4">
              <button onClick={() => saveNotice(true)} className="rounded border border-gray-300 bg-white px-5 py-2 text-gray-700 hover:bg-gray-50">存草稿</button>
              <button onClick={closeForm} className="rounded border border-gray-300 bg-white px-5 py-2 text-gray-700 hover:bg-gray-50">取消</button>
              <button onClick={() => saveNotice(false)} className="rounded bg-[#337AB7] px-5 py-2 font-medium text-white hover:bg-[#5695C4]">发布</button>
            </div>
          </div>
        </div>
      )}

      {detailItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/30" onClick={() => setDetailItem(null)} />
          <div className="relative flex max-h-[80vh] w-[640px] max-w-[calc(100vw-32px)] flex-col bg-white shadow-xl">
            <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-6 py-4">
              <span className="text-base font-semibold text-gray-900">公告详情</span>
              <button onClick={() => setDetailItem(null)} aria-label="关闭" className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
            </div>
            <div className="overflow-y-auto px-6 py-4 text-sm">
              <div className="mb-2 text-base font-medium text-gray-900">{detailItem.title}</div>
              <div className="mb-4 flex flex-wrap gap-x-6 gap-y-1 text-xs text-gray-500">
                <span>位置：{detailItem.location}</span>
                <span>状态：{detailItem.status}</span>
                <span>时效：{formatValidity(detailItem.validity)}</span>
                {detailItem.sendTime && <span>发送时间：{detailItem.sendTime}</span>}
                <span>更新时间：{detailItem.updatedAt}</span>
              </div>
              <div className="rounded border border-gray-200 bg-gray-50 p-4 leading-6 text-gray-700">
                {detailTypeContent(detailItem)}
              </div>
              <div className="mt-3 text-xs text-gray-500">
                可见范围：{detailItem.scope.length > 0 ? detailItem.scope.map(selection => selection.name).join('、') : '全员可见'}
              </div>
            </div>
            <div className="flex shrink-0 justify-end border-t border-gray-100 px-6 py-4">
              <button onClick={() => setDetailItem(null)} className="rounded border border-gray-300 bg-white px-5 py-2 text-gray-700 hover:bg-gray-50">关闭</button>
            </div>
          </div>
        </div>
      )}

      {confirmAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/30" onClick={() => setConfirmAction(null)} />
          <div className="relative w-[420px] max-w-[calc(100vw-32px)] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
              <span className="text-base font-semibold text-gray-900">
                {confirmAction.kind === 'delete' ? '删除确认' : confirmAction.kind === 'publish' ? '发布确认' : '发送确认'}
              </span>
              <button onClick={() => setConfirmAction(null)} aria-label="关闭" className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
            </div>
            <div className="px-6 py-5 text-sm text-gray-700">
              {confirmAction.kind === 'delete' && <>确认删除公告「{confirmAction.item.title}」？删除后不可恢复。</>}
              {confirmAction.kind === 'publish' && (
                confirmAction.item.location === 'i吉祥IM'
                  ? <>确认发布公告「{confirmAction.item.title}」？发布后将按发送时间 {confirmAction.item.sendTime} 推送至 i吉祥IM。</>
                  : <>确认发布公告「{confirmAction.item.title}」？发布后在时效范围内对可见范围成员展示。</>
              )}
              {confirmAction.kind === 'send' && <>确认将公告「{confirmAction.item.title}」发送企微消息？（原型模拟）</>}
            </div>
            <div className="flex justify-end gap-3 border-t border-gray-100 px-6 py-4">
              <button onClick={() => setConfirmAction(null)} className="rounded border border-gray-300 bg-white px-5 py-2 text-gray-700 hover:bg-gray-50">取消</button>
              <button
                onClick={runConfirmAction}
                className={`rounded px-5 py-2 font-medium text-white ${confirmAction.kind === 'delete' ? 'bg-red-500 hover:bg-red-600' : 'bg-[#337AB7] hover:bg-[#5695C4]'}`}
              >
                确认
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed left-1/2 top-20 z-[60] -translate-x-1/2 rounded bg-gray-900 px-4 py-2 text-sm text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
