import { useState, useRef, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MessageCircle, HelpCircle, Calendar, Table,
  LayoutGrid,
  Sparkles, Pencil, Minus, AlignJustify, Search, Users,
  Plus, ChevronDown, Info, Check, X, CheckCircle2
} from 'lucide-react';
import { NAV_ICON_ACCEPT_ATTR, isValidCardAddress, readNavIconAsDataUrl } from '../utils/cardIcon';
import { compareUserGroupByName, getUserGroups, subscribeUserGroups, type UserGroupRecord } from '../data/userGroups';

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

const ALL_APPS: AppItem[] = [
  { id: 'msg', label: '消息', icon: <MessageCircle size={18} />, color: 'text-[#337AB7]' },
  { id: 'portal', label: '工作门户', icon: <LayoutGrid size={18} />, color: 'text-[#337AB7]' },
  { id: 'cal', label: '日历', icon: <Calendar size={18} />, color: 'text-[#337AB7]' },
  { id: 'knowledge', label: '知识库', icon: <HelpCircle size={18} />, color: 'text-[#337AB7]' },
  { id: 'business', label: '业务系统', icon: <Table size={18} />, color: 'text-[#337AB7]' },
  { id: 'ruyi', label: '如意空间', icon: <Sparkles size={18} />, color: 'text-[#337AB7]' },
];

type EditSnapshot =
  | { scope: 'default'; tiles: AppItem[] }
  | { scope: 'group'; groupId: string; tiles: AppItem[] };

export default function NavigationConfig() {
  const [activeTab, setActiveTab] = useState<'default' | 'custom'>('default');
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [isEditing, setIsEditing] = useState(false);
  // 默认配置独立一套磁贴；用户组自定义配置按用户组隔离，操作区域展示/编辑当前作用域
  const [defaultTiles, setDefaultTiles] = useState<AppItem[]>(ALL_APPS);
  const [customTilesByGroup, setCustomTilesByGroup] = useState<Record<string, AppItem[]>>({});
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [tileModal, setTileModal] = useState<{ mode: 'add' | 'edit'; app?: AppItem } | null>(null);
  const [tileForm, setTileForm] = useState<TileForm>({ link: '', name: '', iconUrl: '' });
  const [toast, setToast] = useState('');
  const [toastError, setToastError] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<number | undefined>(undefined);
  const navigate = useNavigate();
  // 进入编辑态时的磁贴快照（含所属作用域）：取消/切换作用域时整体还原
  const editSnapshotRef = useRef<EditSnapshot | null>(null);

  // 「编辑用户组」排序弹框（需求 custom-20261208-001）：拖动调整用户组优先级，确定保存
  const [sortModal, setSortModal] = useState<{ groups: UserGroupRecord[] } | null>(null);
  const [sortDraggingId, setSortDraggingId] = useState<string | null>(null);
  const sortListRef = useRef<HTMLDivElement | null>(null);
  const sortDragRef = useRef<{ pointerId: number; groupId: string; startY: number; moved: boolean; slots: Array<{ center: number }> } | null>(null);

  // 「添加用户组」弹框（左勾选/右已选，反显当前配置）：下一步进入排序弹框
  const [addGroupModal, setAddGroupModal] = useState<{ selected: string[] } | null>(null);
  const [addKeyword, setAddKeyword] = useState('');

  // 用户组下拉与「用户组管理」同一数据源并订阅变更；顺序同口径：手动组按名称序在前、系统同步组按名称序在后
  const [userGroupsLive, setUserGroupsLive] = useState<UserGroupRecord[]>(getUserGroups);
  useEffect(() => subscribeUserGroups(() => setUserGroupsLive(getUserGroups())), []);
  const userGroupOptions = useMemo(() => [
    ...userGroupsLive.filter(group => group.source === 'manual').sort(compareUserGroupByName),
    ...userGroupsLive.filter(group => group.source === 'sync').sort(compareUserGroupByName),
  ], [userGroupsLive]);
  // 已设置自定义导航栏的用户组（顺序即优先级）：下拉仅展示这些组；默认仅「决策层」已设置
  const [configuredGroupIds, setConfiguredGroupIds] = useState<string[]>(['decision-layer']);
  const configuredGroups = useMemo(() => {
    const byId = new Map(userGroupOptions.map(group => [group.id, group]));
    return configuredGroupIds.map(id => byId.get(id)).filter((group): group is UserGroupRecord => Boolean(group));
  }, [userGroupOptions, configuredGroupIds]);
  const selectedConfigured = configuredGroupIds.includes(selectedGroupId);
  const effectiveSelectedId = selectedConfigured ? selectedGroupId : (configuredGroups[0]?.id ?? '');
  const isDefaultTab = activeTab === 'default';
  const tiles = isDefaultTab ? defaultTiles : (customTilesByGroup[effectiveSelectedId] ?? ALL_APPS);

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

  // 当前作用域（默认配置 / 选中用户组）磁贴更新
  const updateActiveTiles = (updater: (prev: AppItem[]) => AppItem[]) => {
    if (activeTab === 'default') setDefaultTiles(updater);
    else setCustomTilesByGroup(prev => ({ ...prev, [effectiveSelectedId]: updater(prev[effectiveSelectedId] ?? ALL_APPS) }));
  };

  const restoreSnapshot = () => {
    const snap = editSnapshotRef.current;
    if (!snap) return;
    if (snap.scope === 'default') setDefaultTiles(snap.tiles);
    else setCustomTilesByGroup(prev => ({ ...prev, [snap.groupId]: snap.tiles }));
  };

  // 编辑态切换作用域（页签/用户组）：放弃未保存的修改并退出编辑
  const discardEditing = () => {
    if (!isEditing) return false;
    restoreSnapshot();
    editSnapshotRef.current = null;
    setIsEditing(false);
    return true;
  };

  const switchTab = (tab: 'default' | 'custom') => {
    if (tab === activeTab) return;
    if (discardEditing()) showToast('切换页签，未保存的修改已放弃');
    setActiveTab(tab);
  };

  const handleSelectGroup = (groupId: string) => {
    setDropdownOpen(false);
    if (groupId === effectiveSelectedId) return;
    if (discardEditing()) showToast('切换用户组，未保存的修改已放弃');
    setSelectedGroupId(groupId);
  };

  const handleRemoveTile = (tileId: string) => {
    if (tiles.length <= 2) return; // 最小限制
    updateActiveTiles(prev => prev.filter(tile => tile.id !== tileId));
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
    showToast(activeTab === 'default' ? '默认配置已保存' : '自定义配置已保存');
  };

  const handleCancel = () => {
    restoreSnapshot();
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
      updateActiveTiles(prev => [...prev, {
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
      updateActiveTiles(prev => prev.map(tile => (tile.id === targetId ? { ...tile, label: name, link, iconUrl: tileForm.iconUrl } : tile)));
      showToast('磁贴已更新');
    }
    setTileModal(null);
  };

  // 「编辑用户组」：直接打开排序弹框，对已配置组调整优先级
  const openSortModal = () => {
    setDropdownOpen(false);
    if (configuredGroups.length === 0) { showToast('请先通过「添加用户组」设置导航栏用户组', true); return; }
    setSortModal({ groups: configuredGroups });
  };

  const closeAddGroupModal = () => setAddGroupModal(null);

  // 「添加用户组」弹框：左侧从用户组管理勾选、右侧已选并反显当前配置
  const openAddGroupModal = () => {
    setDropdownOpen(false);
    setAddKeyword('');
    setAddGroupModal({ selected: [...configuredGroupIds] });
  };

  const toggleAddGroup = (groupId: string) => {
    setAddGroupModal(prev => {
      if (!prev) return prev;
      return prev.selected.includes(groupId)
        ? { selected: prev.selected.filter(id => id !== groupId) }
        : { selected: [...prev.selected, groupId] };
    });
  };

  const removeAddGroup = (groupId: string) => {
    setAddGroupModal(prev => (prev ? { selected: prev.selected.filter(id => id !== groupId) } : prev));
  };

  const clearAddGroups = () => setAddGroupModal(prev => (prev ? { selected: [] } : prev));

  // 下一步：进入排序弹框——原有已配置组保持相对顺序，本次新选按勾选顺序追加
  const goAddSortStep = () => {
    if (!addGroupModal || addGroupModal.selected.length === 0) return;
    const byId = new Map(userGroupOptions.map(group => [group.id, group]));
    const kept = configuredGroupIds.filter(id => addGroupModal.selected.includes(id));
    const added = addGroupModal.selected.filter(id => !configuredGroupIds.includes(id));
    const groups = [...kept, ...added]
      .map(id => byId.get(id))
      .filter((group): group is UserGroupRecord => Boolean(group));
    setAddGroupModal(null);
    setSortModal({ groups });
  };

  const goCreateUserGroup = () => {
    setAddGroupModal(null);
    navigate('/admin/system/user-groups');
  };

  const closeSortModal = () => {
    sortDragRef.current = null;
    setSortDraggingId(null);
    setSortModal(null);
  };

  const moveSortItem = (groupId: string, direction: -1 | 1) => {
    setSortModal(prev => {
      if (!prev) return prev;
      const from = prev.groups.findIndex(group => group.id === groupId);
      const to = from + direction;
      if (from === -1 || to < 0 || to >= prev.groups.length) return prev;
      const next = [...prev.groups];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return { groups: next };
    });
  };

  // 手柄按下即占用指针启动拖拽；行槽位按下时缓存（行高一致，交换后槽位几何不变）
  const beginSortDrag = (event: React.PointerEvent<HTMLButtonElement>, groupId: string) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const rows = sortListRef.current ? Array.from(sortListRef.current.querySelectorAll<HTMLElement>('[data-sort-row]')) : [];
    const slots = rows.map(row => {
      const rect = row.getBoundingClientRect();
      return { center: rect.top + rect.height / 2 };
    });
    sortDragRef.current = { pointerId: event.pointerId, groupId, startY: event.clientY, moved: false, slots };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const handleSortDragMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    const drag = sortDragRef.current;
    if (!drag || event.pointerId !== drag.pointerId) return;
    if (!drag.moved && Math.abs(event.clientY - drag.startY) < 4) return; // 拖动阈值：避免点击误判
    drag.moved = true;
    setSortDraggingId(drag.groupId);
    setSortModal(prev => {
      if (!prev) return prev;
      const from = prev.groups.findIndex(group => group.id === drag.groupId);
      if (from === -1 || drag.slots.length === 0) return prev;
      let slot = 0;
      let best = Infinity;
      drag.slots.forEach((s, index) => {
        const distance = Math.abs(event.clientY - s.center);
        if (distance < best) { best = distance; slot = index; }
      });
      if (slot === from) return prev;
      const next = [...prev.groups];
      const [moved] = next.splice(from, 1);
      next.splice(slot, 0, moved);
      return { groups: next };
    });
  };

  const endSortDrag = (event: React.PointerEvent<HTMLButtonElement>) => {
    const drag = sortDragRef.current;
    if (!drag || event.pointerId !== drag.pointerId) return;
    sortDragRef.current = null;
    setSortDraggingId(null);
  };

  // 确定保存已配置集合与优先级顺序；选中组因此变化且处于编辑态时，先还原未保存修改（与切换用户组同口径）
  const confirmSort = () => {
    if (!sortModal) return;
    const nextOrder = sortModal.groups.map(group => group.id);
    const selectionChanged = !selectedConfigured && (nextOrder[0] ?? '') !== effectiveSelectedId;
    if (selectionChanged && discardEditing()) showToast('用户组导航栏配置已保存，未保存的编辑已放弃');
    else showToast('用户组导航栏配置已保存');
    setConfiguredGroupIds(nextOrder);
    setSortModal(null);
  };

  const selectedGroupName = userGroupOptions.find(group => group.id === effectiveSelectedId)?.name || '';

  // 添加用户组弹框：左侧候选（支持按名称搜索）
  const addKeywordTrim = addKeyword.trim();
  const addCandidateGroups = addKeywordTrim
    ? userGroupOptions.filter(group => group.name.toLowerCase().includes(addKeywordTrim.toLowerCase()))
    : userGroupOptions;

  return (
    <div className="bg-white text-sm text-gray-800">
      {/* Tabs */}
      <div className="border-b border-gray-200 px-6 pt-2">
        <div className="flex gap-8">
          <button
            onClick={() => switchTab('default')}
            className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'default'
                ? 'border-[#337AB7] text-[#337AB7]'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            默认配置
          </button>
          <button
            onClick={() => switchTab('custom')}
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
              <div className="relative" ref={dropdownRef} data-requirement-id="custom-20261208-001">
                <button
                  onClick={() => setDropdownOpen(!dropdownOpen)}
                  className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded text-sm text-gray-700 hover:border-gray-400 transition-colors min-w-[140px]"
                >
                  <span className="flex-1 text-left">{selectedGroupName || '暂无已配置用户组'}</span>
                  <ChevronDown size={16} className={`transition-transform ${dropdownOpen ? 'rotate-180' : ''}`} />
                </button>
                {dropdownOpen && (
                  <div className="absolute top-full left-0 mt-1 w-72 bg-white border border-gray-200 rounded shadow-lg z-50 py-2">
                    <div className="px-3 py-2 text-xs text-gray-400 flex items-start gap-1">
                      <Info size={12} className="mt-0.5 flex-none" />
                      <span>仅展示已设置导航栏的用户组，按优先级排序；成员属于多个用户组时，使用优先级最高的配置</span>
                    </div>
                    {configuredGroups.map(group => (
                      <button
                        key={group.id}
                        onClick={() => handleSelectGroup(group.id)}
                        className="w-full flex items-center justify-between px-3 py-2 text-sm hover:bg-gray-50 transition-colors"
                      >
                        <span className={effectiveSelectedId === group.id ? 'text-[#337AB7] font-medium' : 'text-gray-700'}>
                          {group.name}
                        </span>
                        {effectiveSelectedId === group.id && <Check size={16} className="text-[#337AB7]" />}
                      </button>
                    ))}
                    {configuredGroups.length === 0 && (
                      <div className="px-3 py-4 text-center text-xs text-gray-400">暂无已配置用户组，请点击「添加用户组」</div>
                    )}
                    <div className="border-t border-gray-100 mt-1 pt-1 flex items-center gap-4 px-3 py-2">
                      <button onClick={openAddGroupModal} className="text-sm text-[#337AB7] hover:text-[#5695C4] flex items-center gap-1">
                        <Plus size={14} /> 添加用户组
                      </button>
                      <button onClick={openSortModal} className="text-sm text-[#337AB7] hover:text-[#5695C4] flex items-center gap-1">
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
              onClick={() => { editSnapshotRef.current = isDefaultTab ? { scope: 'default', tiles } : { scope: 'group', groupId: effectiveSelectedId, tiles }; setIsEditing(true); }}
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
            {/* 磁贴按可用宽度自动排布换行，宽度足够时一行放更多 */}
            <div className="flex flex-wrap gap-2">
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

      {/* 添加用户组弹框：左勾选（用户组管理已有组，支持搜索）/ 右已选（反显当前配置），下一步进排序 */}
      {addGroupModal && (
        <div className="fixed inset-0 z-[100] flex items-start justify-center bg-black/35 pt-14">
          <div className="w-[800px] rounded-md bg-white shadow-2xl">
            <div className="flex items-start justify-between px-6 py-5">
              <div>
                <h3 className="text-base font-semibold text-gray-900">添加用户组</h3>
                <p className="mt-1.5 text-xs text-gray-500">请选择需要自定义导航栏的用户组</p>
              </div>
              <button
                onClick={closeAddGroupModal}
                className="rounded p-1 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700"
                aria-label="关闭"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-2 divide-x divide-gray-100 border-y border-gray-100">
              {/* 左侧：可勾选用户组 */}
              <div className="flex flex-col px-5 py-4" data-requirement-id="custom-20261208-003">
                <div className="relative mb-3">
                  <input
                    value={addKeyword}
                    onChange={event => setAddKeyword(event.target.value)}
                    placeholder="请输入用户组名称"
                    className="h-9 w-full rounded border border-gray-300 pl-9 pr-3 text-sm outline-none transition-colors placeholder:text-gray-400 focus:border-[#337AB7]"
                  />
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                </div>
                <div className="max-h-[340px] overflow-y-auto">
                  {addCandidateGroups.map(group => {
                    const checked = addGroupModal.selected.includes(group.id);
                    return (
                      <button
                        key={group.id}
                        type="button"
                        role="checkbox"
                        aria-checked={checked}
                        onClick={() => toggleAddGroup(group.id)}
                        className="flex w-full items-center gap-3 rounded px-3 py-2.5 text-left transition-colors hover:bg-gray-50"
                      >
                        <span
                          aria-hidden="true"
                          className={`flex h-4 w-4 flex-none items-center justify-center rounded-sm border transition-colors ${
                            checked ? 'border-[#337AB7] bg-[#337AB7] text-white' : 'border-gray-300 bg-white'
                          }`}
                        >
                          {checked && <Check size={12} />}
                        </span>
                        <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-[#eef4fa] text-[#337AB7]">
                          <Users size={14} />
                        </span>
                        <span className={`truncate text-sm ${checked ? 'font-medium text-gray-900' : 'text-gray-700'}`}>{group.name}</span>
                      </button>
                    );
                  })}
                  {addCandidateGroups.length === 0 && (
                    <div className="px-3 py-8 text-center text-sm text-gray-400">未找到匹配的用户组</div>
                  )}
                </div>
              </div>

              {/* 右侧：已选用户组 */}
              <div className="flex flex-col px-5 py-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-sm text-gray-700">已选：{addGroupModal.selected.length}个用户组</span>
                  <button
                    onClick={clearAddGroups}
                    disabled={addGroupModal.selected.length === 0}
                    className="text-sm text-[#337AB7] transition-colors hover:underline disabled:cursor-not-allowed disabled:text-gray-300 disabled:no-underline"
                  >
                    清空
                  </button>
                </div>
                <div className="max-h-[340px] overflow-y-auto">
                  {addGroupModal.selected.map(id => {
                    const group = userGroupOptions.find(item => item.id === id);
                    if (!group) return null;
                    return (
                      <div key={id} className="flex items-center gap-3 rounded px-3 py-2.5 transition-colors hover:bg-gray-50">
                        <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-[#eef4fa] text-[#337AB7]">
                          <Users size={14} />
                        </span>
                        <span className="min-w-0 flex-1 truncate text-sm text-gray-800">{group.name}</span>
                        <button
                          onClick={() => removeAddGroup(id)}
                          aria-label={`移除「${group.name}」`}
                          className="flex h-6 w-6 flex-none items-center justify-center rounded text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    );
                  })}
                  {addGroupModal.selected.length === 0 && (
                    <div className="px-3 py-8 text-center text-sm text-gray-400">从左侧勾选需要设置导航栏的用户组</div>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between px-6 py-5">
              <button
                onClick={goCreateUserGroup}
                className="h-8 rounded border border-gray-300 bg-white px-4 text-sm text-gray-800 transition-colors hover:bg-gray-50"
              >
                去新建用户组
              </button>
              <div className="flex items-center gap-3">
                <button
                  onClick={closeAddGroupModal}
                  className="h-8 rounded border border-gray-300 px-5 text-sm text-gray-800 transition-colors hover:bg-gray-50"
                >
                  取消
                </button>
                <button
                  onClick={goAddSortStep}
                  disabled={addGroupModal.selected.length === 0}
                  title={addGroupModal.selected.length === 0 ? '请至少选择一个用户组' : undefined}
                  className="h-8 rounded bg-[#337AB7] px-5 text-sm text-white transition-colors hover:bg-[#5695C4] disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-400"
                >
                  下一步
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 用户组排序弹框（「添加用户组」下一步 /「编辑用户组」入口，需求 custom-20261208-001）：拖动手柄调整优先级，确定保存 */}
      {sortModal && (
        <div className={`fixed inset-0 z-[100] flex items-start justify-center bg-black/35 pt-24 ${sortDraggingId ? 'select-none' : ''}`}>
          <div className="w-[440px] rounded-md bg-white shadow-2xl">
            <div className="flex items-center justify-between px-6 py-5">
              <h3 className="text-sm font-medium text-gray-900">排序</h3>
              <button
                onClick={closeSortModal}
                className="rounded p-1 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700"
                aria-label="关闭"
              >
                <X size={18} />
              </button>
            </div>

            <div ref={sortListRef} className="space-y-3 px-6 pb-6">
              {sortModal.groups.map(group => (
                <div
                  key={group.id}
                  data-sort-row
                  className={`flex h-11 items-center justify-between rounded border px-4 transition-colors ${
                    sortDraggingId === group.id
                      ? 'border-[#337AB7] bg-[#eef6fc] shadow-sm'
                      : 'border-gray-200 bg-white'
                  }`}
                >
                  <span className="min-w-0 truncate text-sm text-gray-800">{group.name}</span>
                  <button
                    type="button"
                    aria-label={`拖动调整「${group.name}」优先级顺序`}
                    className={`-mr-1 flex h-8 w-7 flex-none items-center justify-center text-gray-500 transition-colors hover:text-gray-700 ${
                      sortDraggingId === group.id ? 'cursor-grabbing' : 'cursor-grab'
                    }`}
                    style={{ touchAction: 'none' }}
                    onPointerDown={event => beginSortDrag(event, group.id)}
                    onPointerMove={handleSortDragMove}
                    onPointerUp={endSortDrag}
                    onPointerCancel={endSortDrag}
                    onKeyDown={event => {
                      if (event.key === 'ArrowUp') { event.preventDefault(); moveSortItem(group.id, -1); }
                      if (event.key === 'ArrowDown') { event.preventDefault(); moveSortItem(group.id, 1); }
                    }}
                  >
                    <AlignJustify size={18} />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-3 border-t border-gray-100 px-6 py-5">
              <button
                onClick={closeSortModal}
                className="h-8 rounded border border-gray-300 px-5 text-sm text-gray-800 transition-colors hover:bg-gray-50"
              >
                取消
              </button>
              <button
                onClick={confirmSort}
                className="h-8 rounded bg-[#337AB7] px-5 text-sm text-white transition-colors hover:bg-[#5695C4]"
              >
                确定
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
