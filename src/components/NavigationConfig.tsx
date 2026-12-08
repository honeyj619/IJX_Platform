import { useState, useRef, useEffect } from 'react';
import {
  MessageCircle, HelpCircle, Calendar, Table,
  LayoutGrid,
  Sparkles, Pencil, Minus,
  Plus, ChevronDown, Info, Check, X, CheckCircle2
} from 'lucide-react';
import { NAV_ICON_ACCEPT_ATTR, isValidCardAddress, readNavIconAsDataUrl } from '../utils/cardIcon';

interface AppItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  color: string;
  /** 自定义上传的 SVG 图标（Data URL）；存在时优先于内置 icon 展示 */
  iconUrl?: string;
  /** 磁贴跳转地址 */
  link?: string;
}

interface TileForm {
  link: string;
  name: string;
  iconUrl: string;
}

interface UserGroup {
  id: string;
  name: string;
}

const ALL_APPS: AppItem[] = [
  { id: 'msg', label: '消息', icon: <MessageCircle size={18} />, color: 'text-[#337AB7]' },
  { id: 'portal', label: '工作门户', icon: <LayoutGrid size={18} />, color: 'text-[#337AB7]' },
  { id: 'cal', label: '日历', icon: <Calendar size={18} />, color: 'text-[#337AB7]' },
  { id: 'knowledge', label: '知识库', icon: <HelpCircle size={18} />, color: 'text-[#337AB7]' },
  { id: 'business', label: '业务系统', icon: <Table size={18} />, color: 'text-[#337AB7]' },
  { id: 'ruyi', label: '如意空间', icon: <Sparkles size={18} />, color: 'text-[#337AB7]' },
];

const USER_GROUPS: UserGroup[] = [
  { id: 'admin', name: '管理层' },
];

export default function NavigationConfig() {
  const [activeTab, setActiveTab] = useState<'default' | 'custom'>('custom');
  const [selectedGroup, setSelectedGroup] = useState<string>('admin');
  const [isEditing, setIsEditing] = useState(false);
  const [tiles, setTiles] = useState<AppItem[]>(ALL_APPS);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [tileModal, setTileModal] = useState<{ mode: 'add' | 'edit'; app?: AppItem } | null>(null);
  const [tileForm, setTileForm] = useState<TileForm>({ link: '', name: '', iconUrl: '' });
  const [toast, setToast] = useState('');
  const [toastError, setToastError] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<number | undefined>(undefined);
  // 进入编辑态时的磁贴快照：取消时整体还原
  const editSnapshotRef = useRef<AppItem[] | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => () => window.clearTimeout(toastTimerRef.current), []);

  // 轻提示（ADMIN_UI_GUIDELINES §4.4）：顶部水平居中、错误红底、同屏一条
  const showToast = (message: string, isError = false) => {
    setToast(message);
    setToastError(isError);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => { setToast(''); setToastError(false); }, 2400);
  };

  const handleRemoveTile = (tileId: string) => {
    if (tiles.length <= 2) return; // 最小限制
    setTiles(prev => prev.filter(tile => tile.id !== tileId));
  };

  const getAppLink = (appId: string) => {
    const appLinks: Record<string, string> = {
      msg: 'https://ijx.juneyaoair.com/message',
      portal: 'https://ijx.juneyaoair.com/enterprise',
      cal: 'https://ijx.juneyaoair.com/calendar',
      knowledge: 'https://ijx.juneyaoair.com/knowledge',
      business: 'https://ijx.juneyaoair.com/business',
      ruyi: 'https://ijx.juneyaoair.com/ruyi-zone',
    };
    return appLinks[appId] || 'https://ijx.juneyaoair.com/';
  };

  const openAddTileModal = () => {
    setTileForm({ link: '', name: '', iconUrl: '' });
    setTileModal({ mode: 'add' });
  };

  const openEditTileModal = (app: AppItem) => {
    if (!isEditing) return;
    setTileForm({ link: app.link ?? getAppLink(app.id), name: app.label, iconUrl: app.iconUrl ?? '' });
    setTileModal({ mode: 'edit', app });
  };

  const closeTileModal = () => {
    setTileModal(null);
  };

  const handleSave = () => {
    editSnapshotRef.current = null;
    setIsEditing(false);
    showToast('导航配置已保存');
  };

  const handleCancel = () => {
    if (editSnapshotRef.current) setTiles(editSnapshotRef.current);
    editSnapshotRef.current = null;
    setIsEditing(false);
  };

  // 磁贴图标上传：仅 SVG（utils/cardIcon 导航图标契约）
  const handleIconFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const result = await readNavIconAsDataUrl(file);
    if (result.error) showToast(result.error, true);
    else setTileForm(prev => ({ ...prev, iconUrl: result.dataUrl ?? '' }));
    event.target.value = '';
  };

  const handleTileSubmit = () => {
    const link = tileForm.link.trim();
    const name = tileForm.name.trim();
    if (!link) { showToast('请填写链接地址', true); return; }
    if (!(isValidCardAddress(link) && /^https?:/i.test(link))) { showToast('链接地址格式不正确，请填写 HTTP 或 HTTPS 地址', true); return; }
    if (!name) { showToast('请填写展示名称', true); return; }
    if (!tileForm.iconUrl) { showToast('请上传 SVG 格式图标', true); return; }
    if (tileModal.mode === 'add') {
      if (tiles.length >= 25) { showToast('磁贴数量已达上限（25 个）', true); return; }
      setTiles(prev => [...prev, {
        id: `custom-${Date.now()}`,
        label: name,
        icon: null,
        color: 'text-[#337AB7]',
        iconUrl: tileForm.iconUrl,
        link,
      }]);
      showToast('磁贴已添加');
    } else if (tileModal.app) {
      const targetId = tileModal.app.id;
      setTiles(prev => prev.map(tile => (tile.id === targetId ? { ...tile, label: name, link, iconUrl: tileForm.iconUrl } : tile)));
      showToast('磁贴已更新');
    }
    setTileModal(null);
  };

  const selectedGroupName = USER_GROUPS.find(g => g.id === selectedGroup)?.name || '';

  return (
    <div className="bg-white text-sm text-gray-800">
      {/* Tabs */}
      <div className="border-b border-gray-200 px-6 pt-2">
        <div className="flex gap-8">
          <button
            onClick={() => setActiveTab('default')}
            className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'default'
                ? 'border-[#337AB7] text-[#337AB7]'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            默认配置
          </button>
          <button
            onClick={() => setActiveTab('custom')}
            className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'custom'
                ? 'border-[#337AB7] text-[#337AB7]'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            基于用户组自定义配置
          </button>
        </div>
      </div>

      {/* Top bar */}
      <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
        <div className="flex items-center gap-4">
          {activeTab === 'default' ? (
            <span className="text-sm text-gray-700">导航栏默认配置</span>
          ) : (
            <>
              {/* User group dropdown */}
              <div className="relative" ref={dropdownRef}>
                <button
                  onClick={() => setDropdownOpen(!dropdownOpen)}
                  className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded text-sm text-gray-700 hover:border-gray-400 transition-colors min-w-[140px]"
                >
                  <span className="flex-1 text-left">{selectedGroupName}</span>
                  <ChevronDown size={16} className={`transition-transform ${dropdownOpen ? 'rotate-180' : ''}`} />
                </button>
                {dropdownOpen && (
                  <div className="absolute top-full left-0 mt-1 w-72 bg-white border border-gray-200 rounded shadow-lg z-50 py-2">
                    <div className="px-3 py-2 text-xs text-gray-400 flex items-center gap-1">
                      <Info size={12} />
                      为用户组自定义导航栏，优先级从高到低
                    </div>
                    {USER_GROUPS.map(group => (
                      <button
                        key={group.id}
                        onClick={() => { setSelectedGroup(group.id); setDropdownOpen(false); }}
                        className="w-full flex items-center justify-between px-3 py-2 text-sm hover:bg-gray-50 transition-colors"
                      >
                        <span className={selectedGroup === group.id ? 'text-[#337AB7] font-medium' : 'text-gray-700'}>
                          {group.name}
                        </span>
                        {selectedGroup === group.id && <Check size={16} className="text-[#337AB7]" />}
                      </button>
                    ))}
                    <div className="border-t border-gray-100 mt-1 pt-1 flex items-center gap-4 px-3 py-2">
                      <button className="text-sm text-[#337AB7] hover:text-[#5695C4] flex items-center gap-1">
                        <Plus size={14} /> 新建用户组
                      </button>
                      <button className="text-sm text-[#337AB7] hover:text-[#5695C4] flex items-center gap-1">
                        <Pencil size={14} /> 编辑用户组
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <span className="text-sm text-gray-500 flex items-center gap-1">
                可为不同用户组配置不同的应用
                <Info size={14} className="text-gray-400" />
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-3">
          {isEditing ? (
            <>
              <button
                onClick={handleCancel}
                className="px-4 py-2 border border-gray-300 rounded text-sm text-gray-700 hover:bg-gray-50 transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleSave}
                className="px-4 py-2 bg-[#337AB7] text-white rounded text-sm hover:bg-[#5695C4] transition-colors"
              >
                保存
              </button>
            </>
          ) : (
            <button
              onClick={() => { editSnapshotRef.current = tiles; setIsEditing(true); }}
              className="px-4 py-2 border border-gray-300 rounded text-sm text-gray-700 hover:bg-gray-50 transition-colors flex items-center gap-1.5"
            >
              <Pencil size={14} /> 编辑导航
            </button>
          )}
        </div>
      </div>

      {/* Main content */}
      <div className="bg-[#eef1f5] p-5">
        {/* Operation Area */}
        <div className="bg-white p-5">
          <div className="flex items-center gap-2 mb-4">
            <h3 className="text-sm font-medium text-gray-900">操作区域</h3>
            <span className="text-xs text-gray-400">(数量限制: 2~25个)</span>
          </div>

          <div className="w-full border border-gray-200 bg-white p-2">
            <div className="grid grid-cols-[repeat(4,88px)] gap-2">
              {tiles.map((app) => (
                <div
                  key={app.id}
                  role={isEditing ? 'button' : undefined}
                  tabIndex={isEditing ? 0 : undefined}
                  onClick={() => openEditTileModal(app)}
                  onKeyDown={(event) => {
                    if (!isEditing) return;
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      openEditTileModal(app);
                    }
                  }}
                  className="relative flex h-[74px] w-[88px] flex-none flex-col items-center justify-center gap-1 rounded border border-gray-200 bg-white p-1 transition-colors hover:border-gray-200"
                >
                  {isEditing && (
                    <button
                      onClick={(event) => {
                        event.stopPropagation();
                        handleRemoveTile(app.id);
                      }}
                      className="absolute -top-2 -right-2 w-5 h-5 bg-gray-400 hover:bg-red-500 rounded-full flex items-center justify-center text-white transition-colors z-10"
                      disabled={tiles.length <= 2}
                    >
                      <Minus size={12} />
                    </button>
                  )}
                  {app.iconUrl ? (
                    <img src={app.iconUrl} alt="" className="h-6 w-6 object-contain" />
                  ) : (
                    <div className={`w-6 h-6 flex items-center justify-center ${app.color}`}>
                      {app.icon}
                    </div>
                  )}
                  <span className="text-[10px] leading-tight text-gray-600 text-center">{app.label}</span>
                </div>
              ))}

              {isEditing && (
                <button
                  onClick={openAddTileModal}
                  className="flex h-[74px] w-[88px] flex-none flex-col items-center justify-center gap-1 rounded border border-dashed border-gray-300 bg-white p-1 transition-colors hover:border-[#337AB7] hover:bg-[#eef6fc]/30"
                >
                  <div className="w-6 h-6 flex items-center justify-center text-gray-400">
                    <Plus size={18} />
                  </div>
                  <span className="text-[10px] leading-tight text-gray-500 text-center">
                    添加磁贴
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {tileModal && (
        <div className="fixed inset-0 z-[100] flex items-start justify-center bg-black/35 pt-24">
          <div className="w-[540px] rounded-md bg-white shadow-2xl">
            <div className="flex items-center justify-between px-6 py-5">
              <div>
                <h3 className="text-sm font-medium text-gray-900">{tileModal.mode === 'add' ? '添加' : '编辑'}</h3>
                <p className="mt-2 text-xs text-gray-500">可添加任意网页链接，如云文档、多维表格，仅对 7.0 及以上版本生效</p>
              </div>
              <button
                onClick={closeTileModal}
                className="rounded p-1 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700"
                aria-label="关闭"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-6 px-6 pb-8">
              <label className="block">
                <span className="text-sm text-gray-900">链接地址<span className="text-red-500">*</span></span>
                <input
                  value={tileForm.link}
                  onChange={(event) => setTileForm(prev => ({ ...prev, link: event.target.value }))}
                  className="mt-2 h-8 w-full rounded border border-gray-300 px-3 text-sm outline-none transition-colors placeholder:text-gray-400 focus:border-[#337AB7]"
                  placeholder="请填写 HTTP 或 HTTPS 地址"
                />
              </label>

              <label className="block">
                <span className="text-sm text-gray-900">展示名称<span className="text-red-500">*</span></span>
                <input
                  value={tileForm.name}
                  onChange={(event) => setTileForm(prev => ({ ...prev, name: event.target.value }))}
                  className="mt-2 h-8 w-full rounded border border-gray-300 px-3 text-sm outline-none transition-colors placeholder:text-gray-400 focus:border-[#337AB7]"
                  placeholder="请填写链接展示名称"
                />
              </label>

              <div>
                <div className="text-sm text-gray-900">展示图标<span className="text-red-500">*</span></div>
                <div className="mt-2 flex items-center gap-5">
                  {tileForm.iconUrl ? (
                    <div className="relative">
                      <label
                        className="block h-[72px] w-[72px] cursor-pointer rounded border border-gray-300 bg-white p-2 transition-colors hover:border-[#337AB7]"
                        title="点击替换图标"
                      >
                        <img src={tileForm.iconUrl} alt="图标预览" className="h-full w-full object-contain" />
                        <input type="file" accept={NAV_ICON_ACCEPT_ATTR} className="hidden" onChange={handleIconFile} />
                      </label>
                      <button
                        onClick={() => setTileForm(prev => ({ ...prev, iconUrl: '' }))}
                        className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-gray-300 bg-white text-gray-500 transition-colors hover:border-red-400 hover:text-red-500"
                        aria-label="移除图标"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ) : (
                    <label className="flex h-[72px] w-[72px] cursor-pointer flex-col items-center justify-center rounded border border-dashed border-gray-300 bg-gray-50 text-gray-800 transition-colors hover:border-[#337AB7] hover:bg-[#eef6fc]">
                      <Plus size={24} />
                      <span className="mt-1 text-[10px] text-gray-500">点击上传</span>
                      <input type="file" accept={NAV_ICON_ACCEPT_ATTR} className="hidden" onChange={handleIconFile} />
                    </label>
                  )}
                  <div className="text-xs text-gray-700">
                    <div>仅支持 SVG 格式，512KB 以内，无圆角</div>
                    <div className="mt-1 text-gray-400">已上传的图标可点击图片重新上传替换</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-gray-100 px-6 py-5">
              <button
                onClick={closeTileModal}
                className="h-8 rounded border border-gray-300 px-5 text-sm text-gray-800 transition-colors hover:bg-gray-50"
              >
                取消
              </button>
              <button
                onClick={handleTileSubmit}
                className="h-8 rounded bg-[#337AB7] px-5 text-sm text-white transition-colors hover:bg-[#5695C4]"
              >
                {tileModal.mode === 'add' ? '添加' : '保存'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 轻提示（§4.4 顶部居中）：层级高于磁贴弹框，保证弹框内校验错误可见 */}
      {toast && (
        <div className={`fixed left-1/2 top-20 z-[110] flex -translate-x-1/2 items-center gap-2 rounded px-4 py-2 text-sm text-white shadow-lg ${toastError ? 'bg-red-600' : 'bg-gray-900'}`}>
          <CheckCircle2 size={16} className={toastError ? 'text-red-100' : 'text-green-300'} />
          {toast}
        </div>
      )}
    </div>
  );
}
