import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Image as ImageIcon, Plus, Search, X } from 'lucide-react';
import AdminPagination from './AdminPagination';
import AdminTabs from './AdminTabs';

/**
 * 管理后台-主题装扮管理-主题管理（页面新增原型）
 * 列表字段与现有后台一致：主题名称 / 投放平台 / 类型 / 末次操作时间 / 状态 / 操作
 * 投放平台在 APP / PC 基础上新增「客户端」：主题类别仅「配色」，选中后展示主题色 / 辅助色（10 个字符）
 * 保存 → 未上架；发布 → 上架中（列表内可下架，下架后回到未上架）
 */

const PAGE_SIZE_DEFAULT = 10;

type ThemePlatform = 'APP' | 'PC' | '客户端';
type ThemeType = '主题皮肤' | '开屏广告页' | '登录页' | '头像框' | '配色';
type ThemeStatus = '上架中' | '未上架';

interface ThemeRecord {
  id: number;
  name: string;
  platform: ThemePlatform;
  type: ThemeType;
  time: string;
  status: ThemeStatus;
  start: string;
  end: string;
  /** 开屏广告页：每日展示次数 */
  daily?: string;
  /** APP/PC 主题文件 */
  fileUrl?: string;
  fileName?: string;
  /** 客户端配色：主题色 / 辅助色 */
  themeColor?: string;
  auxColor?: string;
}

const THEME_TYPES: ThemeType[] = ['主题皮肤', '开屏广告页', '登录页', '头像框', '配色'];
const PLATFORMS: ThemePlatform[] = ['APP', 'PC', '客户端'];
/** 主题类别选项：客户端仅「配色」 */
const THEME_CATEGORIES: Record<ThemePlatform, ThemeType[]> = {
  APP: ['开屏广告页', '主题皮肤', '登录页', '头像框'],
  PC: ['登录页', '主题皮肤', '开屏广告页', '头像框'],
  客户端: ['配色'],
};
const COLOR_TYPE: ThemeType = '配色';
const COLOR_MAX_LEN = 10;

const pad = (n: number) => String(n).padStart(2, '0');
const nowText = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

/** 示例数据（原型演示用，非真实业务数据） */
const SAMPLE_THEMES: ThemeRecord[] = [
  { id: 1, name: '云端漫步', platform: 'APP', type: '主题皮肤', time: '2026-11-28 09:12:44', status: '上架中', start: '2026-11-01', end: '2027-02-28', fileUrl: '', fileName: 'cloud-walk.png' },
  { id: 2, name: '冬季暖阳', platform: '客户端', type: '配色', time: '2026-11-25 16:40:21', status: '上架中', start: '2026-12-01', end: '2027-01-31', themeColor: '#F5E6C8', auxColor: '#C88A3D' },
  { id: 3, name: '开屏推广A', platform: 'APP', type: '开屏广告页', time: '2026-11-20 11:05:09', status: '未上架', start: '2026-12-01', end: '2026-12-31', daily: '1次', fileUrl: '', fileName: 'promo-a.png' },
  { id: 4, name: '登录页焕新', platform: 'PC', type: '登录页', time: '2026-11-18 14:22:37', status: '未上架', start: '2026-12-15', end: '2027-03-15', fileUrl: '', fileName: 'login-new.png' },
  { id: 5, name: '蓝金配色', platform: '客户端', type: '配色', time: '2026-11-15 10:00:00', status: '未上架', start: '2026-12-10', end: '2027-06-30', themeColor: '#0A1F44', auxColor: '#D4AF37' },
  { id: 6, name: '国庆头像框', platform: 'APP', type: '头像框', time: '2026-10-08 18:31:02', status: '未上架', start: '2026-09-25', end: '2026-10-15', fileUrl: '', fileName: 'avatar-gq.png' },
  { id: 7, name: '春节开屏', platform: 'APP', type: '开屏广告页', time: '2026-09-30 08:45:51', status: '未上架', start: '2027-01-20', end: '2027-02-10', daily: '2次', fileUrl: '', fileName: 'spring-fes.png' },
  { id: 8, name: 'PC皮肤Beta', platform: 'PC', type: '主题皮肤', time: '2026-09-12 13:09:26', status: '未上架', start: '2026-10-01', end: '2027-09-30', fileUrl: '', fileName: 'pc-beta.png' },
  { id: 9, name: '万圣夜头像框', platform: 'APP', type: '头像框', time: '2026-08-21 20:15:40', status: '未上架', start: '2026-10-25', end: '2026-11-05', fileUrl: '', fileName: 'halloween.png' },
  { id: 10, name: '客户端灰度', platform: '客户端', type: '配色', time: '2026-08-02 09:55:13', status: '未上架', start: '2026-08-05', end: '2027-08-04', themeColor: '#10254E', auxColor: '#7FA8D9' },
];

interface ThemeDraft {
  id: number | null;
  name: string;
  platform: ThemePlatform | '';
  category: ThemeType | '';
  start: string;
  end: string;
  daily: string;
  fileUrl: string;
  fileName: string;
  themeColor: string;
  auxColor: string;
}

const emptyDraft = (): ThemeDraft => ({
  id: null, name: '', platform: '', category: '', start: '', end: '',
  daily: '', fileUrl: '', fileName: '', themeColor: '', auxColor: '',
});

/** 主题文件读取：PNG / JPEG / WebP，≤2MB（原型本地校验） */
const readThemeFileAsDataUrl = (file: File): Promise<{ dataUrl?: string; error?: string }> => new Promise(resolve => {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) { resolve({ error: '主题文件仅支持 PNG、JPEG 或 WebP 格式' }); return; }
  if (file.size > 2 * 1024 * 1024) { resolve({ error: '主题文件不能超过 2MB' }); return; }
  const reader = new FileReader();
  reader.onload = () => resolve({ dataUrl: String(reader.result) });
  reader.onerror = () => resolve({ error: '主题文件读取失败，请重试' });
  reader.readAsDataURL(file);
});

export default function ThemeAdmin() {
  const [themes, setThemes] = useState<ThemeRecord[]>(SAMPLE_THEMES);
  // 查询草稿值（点「查询」后落到已应用条件，规范 3.3）
  const [nameDraft, setNameDraft] = useState('');
  const [statusDraft, setStatusDraft] = useState<'全部' | ThemeStatus>('全部');
  const [platformDraft, setPlatformDraft] = useState<'全部' | ThemePlatform>('全部');
  const [typeDraft, setTypeDraft] = useState<'全部' | ThemeType>('全部');
  const [name, setName] = useState('');
  const [status, setStatus] = useState<'全部' | ThemeStatus>('全部');
  const [platform, setPlatform] = useState<'全部' | ThemePlatform>('全部');
  const [type, setType] = useState<'全部' | ThemeType>('全部');
  const [pageSize, setPageSize] = useState(PAGE_SIZE_DEFAULT);
  const [page, setPage] = useState(1);
  const [editorOpen, setEditorOpen] = useState(false);
  const [detail, setDetail] = useState<ThemeRecord | null>(null);
  const [confirmAction, setConfirmAction] = useState<{ kind: '下架' | '删除'; theme: ThemeRecord } | null>(null);
  const [toast, setToast] = useState('');
  const [toastError, setToastError] = useState(false);
  const [draft, setDraft] = useState<ThemeDraft>(emptyDraft);
  const toastTimerRef = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(toastTimerRef.current), []);
  const showToast = (message: string, isError = false) => {
    setToast(message);
    setToastError(isError);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => { setToast(''); setToastError(false); }, 2400);
  };

  const visibleThemes = useMemo(() => themes
    .filter(item => !name.trim() || item.name.toLowerCase().includes(name.trim().toLowerCase()))
    .filter(item => status === '全部' || item.status === status)
    .filter(item => platform === '全部' || item.platform === platform)
    .filter(item => type === '全部' || item.type === type), [themes, name, status, platform, type]);

  const totalPages = Math.max(1, Math.ceil(visibleThemes.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pagedThemes = visibleThemes.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const applyFilters = () => {
    setName(nameDraft);
    setStatus(statusDraft);
    setPlatform(platformDraft);
    setType(typeDraft);
    setPage(1);
  };

  const resetFilters = () => {
    setNameDraft(''); setStatusDraft('全部'); setPlatformDraft('全部'); setTypeDraft('全部');
    setName(''); setStatus('全部'); setPlatform('全部'); setType('全部');
    setPage(1);
  };

  const openCreate = () => { setDraft(emptyDraft()); setEditorOpen(true); };
  const openEdit = (theme: ThemeRecord) => {
    setDraft({
      id: theme.id,
      name: theme.name,
      platform: theme.platform,
      category: theme.type,
      start: theme.start,
      end: theme.end,
      daily: theme.daily ?? '',
      fileUrl: theme.fileUrl ?? '',
      fileName: theme.fileName ?? '',
      themeColor: theme.themeColor ?? '',
      auxColor: theme.auxColor ?? '',
    });
    setEditorOpen(true);
  };

  const isColorDraft = draft.platform === '客户端' && draft.category === COLOR_TYPE;
  const isMediaDraft = draft.platform === 'APP' || draft.platform === 'PC';
  const showDaily = isMediaDraft && draft.category === '开屏广告页';

  /** 校验；publish 为发布（主题文件 / 每日展示次数一并校验），save 仅核心字段 */
  const validateDraft = (publish: boolean): string | null => {
    if (!draft.name.trim()) return '请输入主题名称';
    if (!draft.platform) return '请选择投放平台';
    if (!draft.category) return '请选择主题类别';
    if (isColorDraft) {
      if (!draft.themeColor.trim()) return '请输入主题色';
      if (!draft.auxColor.trim()) return '请输入辅助色';
      // 客户端/配色：有效期非必填；两端都填写时仅校验先后顺序
      if (draft.start && draft.end && draft.start > draft.end) return '有效期的开始日期需早于结束日期';
    } else {
      if (!draft.start || !draft.end) return '请选择有效期';
      if (draft.start > draft.end) return '有效期的开始日期需早于结束日期';
    }
    if (publish) {
      if (showDaily && !draft.daily) return '请选择每日展示次数';
      if (isMediaDraft && !draft.fileUrl) return '请上传主题文件';
    }
    return null;
  };

  const submitDraft = (publish: boolean) => {
    const error = validateDraft(publish);
    if (error) { showToast(error, true); return; }
    // 状态流转：发布 → 上架中；保存 → 新建为未上架，编辑保持原状态
    const wasOnline = draft.id != null && themes.find(item => item.id === draft.id)?.status === '上架中';
    const nextStatus: ThemeStatus = publish || wasOnline ? '上架中' : '未上架';
    const base: Omit<ThemeRecord, 'id' | 'time' | 'status'> = {
      name: draft.name.trim(),
      platform: draft.platform as ThemePlatform,
      type: draft.category as ThemeType,
      start: draft.start,
      end: draft.end,
      daily: showDaily ? draft.daily : undefined,
      fileUrl: isMediaDraft ? draft.fileUrl : undefined,
      fileName: isMediaDraft ? (draft.fileName || 'theme.png') : undefined,
      themeColor: isColorDraft ? draft.themeColor.trim() : undefined,
      auxColor: isColorDraft ? draft.auxColor.trim() : undefined,
    };
    if (draft.id != null) {
      setThemes(prev => prev.map(item => item.id === draft.id ? { ...item, ...base, status: nextStatus, time: nowText() } : item));
      showToast(publish
        ? '发布成功，主题状态更新为「上架中」，可在列表执行「下架」'
        : nextStatus === '上架中' ? '保存成功，主题状态保持「上架中」' : '保存成功，主题状态为「未上架」');
    } else {
      setThemes(prev => [{ ...base, id: Date.now(), status: nextStatus, time: nowText() }, ...prev]);
      showToast(publish ? '发布成功，主题状态为「上架中」，可在列表执行「下架」' : '保存成功，主题状态为「未上架」');
    }
    setPage(1);
    setEditorOpen(false);
  };

  const executeConfirm = () => {
    if (!confirmAction) return;
    const { kind, theme } = confirmAction;
    if (kind === '下架') {
      setThemes(prev => prev.map(item => item.id === theme.id ? { ...item, status: '未上架', time: nowText() } : item));
      showToast('下架成功，主题状态已更新为「未上架」');
    } else {
      setThemes(prev => prev.filter(item => item.id !== theme.id));
      showToast('删除成功');
    }
    setConfirmAction(null);
  };

  return (
    <div className="min-h-[calc(100vh-7rem)] w-full min-w-0 bg-[#eef1f5] pt-3 text-sm text-gray-800">
      {toast && (
        <div className={`fixed left-1/2 top-20 z-50 flex -translate-x-1/2 items-center gap-2 rounded px-4 py-2 text-sm text-white shadow-lg ${toastError ? 'bg-red-600' : 'bg-gray-900'}`}>
          <CheckCircle2 size={16} className={toastError ? 'text-red-100' : 'text-green-300'} />
          {toast}
        </div>
      )}
      <AdminTabs active="主题管理" />

      {/* 页面头部：面包屑 + 查询筛选区 */}
      <div className="bg-white px-8 py-4">
        <div className="mb-5 text-sm text-gray-500">
          首页 <span className="mx-2">/</span> 系统 <span className="mx-2">/</span> 主题装扮管理 <span className="mx-2">/</span>
          <span className="text-gray-800">主题管理</span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm">
            <span className="text-gray-700">主题名称</span>
            <div className="relative w-60">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={nameDraft}
                onChange={event => setNameDraft(event.target.value)}
                onKeyDown={event => { if (event.key === 'Enter') applyFilters(); }}
                placeholder="请输入"
                className="h-9 w-full rounded border border-gray-300 pl-9 pr-3 outline-none focus:border-[#337AB7]"
              />
            </div>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <span className="text-gray-700">状态</span>
            <select value={statusDraft} onChange={event => setStatusDraft(event.target.value as '全部' | ThemeStatus)} className="h-9 rounded border border-gray-300 bg-white px-3 outline-none focus:border-[#337AB7]">
              <option value="全部">全部</option>
              <option value="上架中">上架中</option>
              <option value="未上架">未上架</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <span className="text-gray-700">投放平台</span>
            <select value={platformDraft} onChange={event => setPlatformDraft(event.target.value as '全部' | ThemePlatform)} className="h-9 rounded border border-gray-300 bg-white px-3 outline-none focus:border-[#337AB7]">
              <option value="全部">全部</option>
              {PLATFORMS.map(item => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <span className="text-gray-700">主题类型</span>
            <select value={typeDraft} onChange={event => setTypeDraft(event.target.value as '全部' | ThemeType)} className="h-9 rounded border border-gray-300 bg-white px-3 outline-none focus:border-[#337AB7]">
              <option value="全部">全部</option>
              {THEME_TYPES.map(item => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <div className="ml-auto flex gap-2">
            <button type="button" onClick={applyFilters} className="rounded bg-[#337AB7] px-5 py-2 font-medium text-white hover:bg-[#5695C4]">查询</button>
            <button type="button" onClick={resetFilters} className="rounded border border-gray-300 bg-white px-5 py-2 text-gray-700 hover:bg-gray-50">重置</button>
          </div>
        </div>
      </div>

      {/* 数据工作面：新增 + 表格 + 分页 */}
      <div className="p-5">
        <div className="bg-white p-5">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <button onClick={openCreate} className="inline-flex items-center gap-1.5 rounded bg-[#337AB7] px-4 py-2 font-medium text-white hover:bg-[#5695C4]">
              <Plus size={15} />
              新增主题
            </button>
          </div>
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[1080px] border-collapse text-left">
              <thead>
                <tr className="bg-gray-50 text-gray-700">
                  <th className="whitespace-nowrap px-3 py-3 font-medium">主题名称</th>
                  <th className="w-[110px] whitespace-nowrap px-3 py-3 font-medium">投放平台</th>
                  <th className="w-[120px] whitespace-nowrap px-3 py-3 font-medium">类型</th>
                  <th className="w-[180px] whitespace-nowrap px-3 py-3 font-medium">末次操作时间</th>
                  <th className="w-[90px] whitespace-nowrap px-3 py-3 font-medium">状态</th>
                  <th className="sticky right-0 w-[240px] whitespace-nowrap border-l border-gray-200 bg-gray-50 px-3 py-3 text-right font-medium">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {pagedThemes.map(theme => (
                  <tr key={theme.id} className="group hover:bg-blue-50/40">
                    <td className="px-3 py-3 font-medium text-gray-900">{theme.name}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-gray-600">{theme.platform}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-gray-600">{theme.type}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-gray-600">{theme.time}</td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <span className={theme.status === '上架中' ? 'text-red-500' : 'text-gray-500'}>{theme.status}</span>
                    </td>
                    <td className="sticky right-0 border-l border-gray-100 bg-white px-3 py-3 text-right transition-colors group-hover:bg-blue-50/40">
                      <div className="flex items-center justify-end gap-2 whitespace-nowrap">
                        <button onClick={() => openEdit(theme)} className="text-[#337AB7] hover:underline">编辑</button>
                        <span className="text-gray-200">|</span>
                        {theme.status === '上架中' ? (
                          <>
                            <button onClick={() => setConfirmAction({ kind: '下架', theme })} className="text-[#337AB7] hover:underline">下架</button>
                            <span className="text-gray-200">|</span>
                            <button onClick={() => setDetail(theme)} className="text-[#337AB7] hover:underline">详情</button>
                            <span className="text-gray-200">|</span>
                            <span className="cursor-not-allowed text-gray-300" title="默认推送功能暂未开放">默认推送</span>
                          </>
                        ) : (
                          <>
                            <button onClick={() => setDetail(theme)} className="text-[#337AB7] hover:underline">详情</button>
                            <span className="text-gray-200">|</span>
                            <button onClick={() => setConfirmAction({ kind: '删除', theme })} className="text-[#337AB7] hover:underline">删除</button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {visibleThemes.length === 0 && (
                  <tr><td colSpan={6} className="px-3 py-10 text-center text-gray-400">暂无符合条件的主题</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-3">
            <AdminPagination total={visibleThemes.length} page={currentPage} pageSize={pageSize} onChange={setPage} />
            <select
              value={pageSize}
              onChange={event => { setPageSize(Number(event.target.value)); setPage(1); }}
              className="h-8 rounded border border-gray-300 bg-white px-2 text-sm text-gray-600 outline-none focus:border-[#337AB7]"
              title="每页条数"
            >
              <option value={10}>10 条/页</option>
              <option value={20}>20 条/页</option>
              <option value={50}>50 条/页</option>
            </select>
          </div>
        </div>
      </div>

      {/* 新增 / 编辑主题：字段随投放平台联动（客户端 → 配色 → 主题色/辅助色） */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-6 py-4">
              <h3 className="text-lg font-semibold text-gray-900">{draft.id != null ? '编辑主题' : '新增主题'}</h3>
              <button onClick={() => setEditorOpen(false)} className="text-gray-400 hover:text-gray-700"><X size={20} /></button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
              <div className="grid grid-cols-[128px_minmax(0,1fr)]">
                <span className="bg-gray-50 px-4 py-3 text-right text-sm text-gray-700"><span className="text-red-500">* </span>主题名称</span>
                <div className="p-3">
                  <input
                    value={draft.name}
                    onChange={event => setDraft(prev => ({ ...prev, name: event.target.value }))}
                    placeholder="请输入"
                    maxLength={30}
                    className="h-9 w-full rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-[#337AB7]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-[128px_minmax(0,1fr)]">
                <span className="bg-gray-50 px-4 py-3 text-right text-sm text-gray-700"><span className="text-red-500">* </span>投放平台</span>
                <div className="p-3">
                  <select
                    value={draft.platform}
                    onChange={event => setDraft(prev => ({ ...prev, platform: event.target.value as ThemePlatform | '', category: '' }))}
                    className={`h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm outline-none focus:border-[#337AB7] ${draft.platform ? 'text-gray-700' : 'text-gray-400'}`}
                  >
                    <option value="">请选择投放平台</option>
                    {PLATFORMS.map(item => <option key={item} value={item}>{item}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-[128px_minmax(0,1fr)]">
                <span className="bg-gray-50 px-4 py-3 text-right text-sm text-gray-700"><span className="text-red-500">* </span>主题类别</span>
                <div className="p-3">
                  <select
                    value={draft.category}
                    onChange={event => setDraft(prev => ({ ...prev, category: event.target.value as ThemeType | '' }))}
                    disabled={!draft.platform}
                    className={`h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm outline-none focus:border-[#337AB7] disabled:cursor-not-allowed disabled:bg-gray-50 ${draft.category ? 'text-gray-700' : 'text-gray-400'}`}
                  >
                    <option value="">请选择主题类别</option>
                    {draft.platform && THEME_CATEGORIES[draft.platform].map(item => <option key={item} value={item}>{item}</option>)}
                  </select>
                </div>
              </div>

              {showDaily && (
                <div className="grid grid-cols-[128px_minmax(0,1fr)]">
                  <span className="bg-gray-50 px-4 py-3 text-right text-sm text-gray-700"><span className="text-red-500">* </span>每日展示次数</span>
                  <div className="p-3">
                    <select
                      value={draft.daily}
                      onChange={event => setDraft(prev => ({ ...prev, daily: event.target.value }))}
                      className={`h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm outline-none focus:border-[#337AB7] ${draft.daily ? 'text-gray-700' : 'text-gray-400'}`}
                    >
                      <option value="">请选择每日展示次数</option>
                      {['1次', '2次', '3次', '不限'].map(item => <option key={item} value={item}>{item}</option>)}
                    </select>
                  </div>
                </div>
              )}

              {isMediaDraft && (
                <div className="grid grid-cols-[128px_minmax(0,1fr)]">
                  <span className="bg-gray-50 px-4 py-3 text-right text-sm text-gray-700"><span className="text-red-500">* </span>主题文件</span>
                  <div className="space-y-1.5 p-3">
                    {draft.fileUrl ? (
                      <div className="relative inline-block">
                        <img src={draft.fileUrl} alt={draft.fileName || '主题文件'} className="h-24 w-24 rounded-lg border border-gray-200 object-cover" />
                        <button type="button" onClick={() => setDraft(prev => ({ ...prev, fileUrl: '', fileName: '' }))} className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full border border-gray-300 bg-white text-gray-500 hover:border-red-400 hover:text-red-500"><X size={12} /></button>
                      </div>
                    ) : (
                      <label className="flex h-24 w-24 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-gray-300 bg-gray-50 hover:border-[#337AB7] hover:bg-blue-50/30">
                        <Plus size={18} className="text-gray-400" />
                        <span className="mt-1 text-xs text-gray-500">上传图片</span>
                        <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={async event => {
                          const file = event.target.files?.[0];
                          if (!file) return;
                          const result = await readThemeFileAsDataUrl(file);
                          if (result.error) showToast(result.error, true);
                          else setDraft(prev => ({ ...prev, fileUrl: result.dataUrl ?? '', fileName: file.name }));
                          event.target.value = '';
                        }} />
                      </label>
                    )}
                    <p className="text-xs text-gray-400">支持 PNG / JPEG / WebP，不超过 2MB</p>
                  </div>
                </div>
              )}

              {isColorDraft && (
                <>
                  <div className="grid grid-cols-[128px_minmax(0,1fr)]">
                    <span className="bg-gray-50 px-4 py-3 text-right text-sm text-gray-700"><span className="text-red-500">* </span>主题色</span>
                    <div className="p-3">
                      <input
                        value={draft.themeColor}
                        onChange={event => setDraft(prev => ({ ...prev, themeColor: event.target.value.slice(0, COLOR_MAX_LEN) }))}
                        placeholder="请输入主题色"
                        maxLength={COLOR_MAX_LEN}
                        className="h-9 w-full rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-[#337AB7]"
                      />
                      <p className="mt-1 text-xs text-gray-400">最多支持录入 {COLOR_MAX_LEN} 个字符</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-[128px_minmax(0,1fr)]">
                    <span className="bg-gray-50 px-4 py-3 text-right text-sm text-gray-700"><span className="text-red-500">* </span>辅助色</span>
                    <div className="p-3">
                      <input
                        value={draft.auxColor}
                        onChange={event => setDraft(prev => ({ ...prev, auxColor: event.target.value.slice(0, COLOR_MAX_LEN) }))}
                        placeholder="请输入辅助色"
                        maxLength={COLOR_MAX_LEN}
                        className="h-9 w-full rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-[#337AB7]"
                      />
                      <p className="mt-1 text-xs text-gray-400">最多支持录入 {COLOR_MAX_LEN} 个字符</p>
                    </div>
                  </div>
                </>
              )}

              <div className="grid grid-cols-[128px_minmax(0,1fr)]">
                <span className="bg-gray-50 px-4 py-3 text-right text-sm text-gray-700">
                  {!isColorDraft && <span className="text-red-500">* </span>}有效期
                </span>
                <div className="p-3">
                  <div className="flex items-center gap-2">
                    <input type="date" value={draft.start} onChange={event => setDraft(prev => ({ ...prev, start: event.target.value }))}
                      className="h-9 rounded-lg border border-gray-300 px-3 text-sm text-gray-700 outline-none focus:border-[#337AB7]" />
                    <span className="text-gray-400">~</span>
                    <input type="date" value={draft.end} onChange={event => setDraft(prev => ({ ...prev, end: event.target.value }))}
                      className="h-9 rounded-lg border border-gray-300 px-3 text-sm text-gray-700 outline-none focus:border-[#337AB7]" />
                  </div>
                  {isColorDraft && <p className="mt-1 text-xs text-gray-400">客户端配色主题可不填，两端都填写时开始日期需早于结束日期</p>}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 justify-end gap-3 border-t border-gray-200 px-6 py-4">
              <button onClick={() => setEditorOpen(false)} className="rounded border border-gray-300 px-4 py-2 text-gray-700 hover:bg-gray-50">取消</button>
              <button onClick={() => submitDraft(false)} className="rounded border border-gray-300 px-4 py-2 text-gray-700 hover:bg-gray-50">保存</button>
              <button onClick={() => submitDraft(true)} className="rounded bg-[#337AB7] px-4 py-2 font-medium text-white hover:bg-[#5695C4]">发布</button>
            </div>
          </div>
        </div>
      )}

      {/* 详情 */}
      {detail && (() => {
        const rows: Array<[string, React.ReactNode]> = [
          ['主题名称', detail.name],
          ['投放平台', detail.platform],
          ['主题类别', detail.type],
        ];
        if (detail.type === COLOR_TYPE) {
          rows.push(['主题色', detail.themeColor || '—'], ['辅助色', detail.auxColor || '—']);
        } else {
          if (detail.type === '开屏广告页') rows.push(['每日展示次数', detail.daily || '—']);
          rows.push(['主题文件', detail.fileName
            ? <span className="inline-flex items-center gap-1.5"><ImageIcon size={14} className="text-gray-400" />{detail.fileName}</span>
            : '—']);
        }
        rows.push(['有效期', [detail.start, detail.end].filter(Boolean).join(' ~ ') || '—']);
        rows.push(['状态', <span className={detail.status === '上架中' ? 'text-red-500' : 'text-gray-500'}>{detail.status}</span>]);
        rows.push(['末次操作时间', detail.time]);
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
            <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
                <h3 className="text-lg font-semibold text-gray-900">主题详情</h3>
                <button onClick={() => setDetail(null)} className="text-gray-400 hover:text-gray-700"><X size={20} /></button>
              </div>
              <div className="px-6 py-2">
                {rows.map(([label, value]) => (
                  <div key={label} className="flex border-b border-gray-50 py-2.5 text-sm last:border-0">
                    <span className="w-28 shrink-0 text-right text-gray-400">{label}</span>
                    <span className="ml-4 min-w-0 break-all text-gray-800">{value}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-end px-6 py-4">
                <button onClick={() => setDetail(null)} className="rounded border border-gray-300 px-4 py-2 text-gray-700 hover:bg-gray-50">关闭</button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 下架 / 删除确认 */}
      {confirmAction && (() => {
        const { kind, theme } = confirmAction;
        const isOffShelf = kind === '下架';
        return (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/35 p-4">
            <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-2xl">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-bold text-gray-950">{isOffShelf ? '确认下架该主题？' : '确认删除该主题？'}</h3>
                  <p className="mt-1 text-sm leading-6 text-gray-500">
                    {isOffShelf ? '下架后主题状态将更新为「未上架」。' : '删除后该主题不可恢复。'}
                  </p>
                </div>
                <button type="button" onClick={() => setConfirmAction(null)} className="rounded p-1.5 text-gray-400 hover:bg-gray-100" title="关闭"><X size={18} /></button>
              </div>
              <div className="mt-5 rounded bg-gray-50 px-4 py-3 text-sm text-gray-700">
                <p><span className="text-gray-400">主题名称：</span>{theme.name}</p>
                <p className="mt-2"><span className="text-gray-400">投放平台：</span>{theme.platform} / {theme.type}</p>
              </div>
              <div className="mt-6 flex justify-end gap-3">
                <button type="button" onClick={() => setConfirmAction(null)} className="rounded border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50">取消</button>
                <button type="button" onClick={executeConfirm} className="rounded bg-[#337AB7] px-4 py-2 text-sm font-semibold text-white hover:bg-[#5695C4]">
                  {isOffShelf ? '确认下架' : '确认删除'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
