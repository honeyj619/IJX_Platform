import { useState, useRef, useEffect } from "react";
import { Search, Hexagon, Plus, X, ClipboardList } from "lucide-react";
import { MAIN_USER_NAME } from "../data/people";
import { useLocation } from 'react-router-dom';
import type { GlobalSearchNavigationState } from '../data/globalSearch';
import { CARD_ICON_ACCEPT_ATTR, isValidCardAddress, readCardIconAsDataUrl } from '../utils/cardIcon';
import {
  getBusinessSystems,
  subscribeBusinessSystems,
  isSystemVisible,
  submitBusinessSystemRequest,
  withdrawBusinessSystemRequest,
  resubmitBusinessSystemRequest,
  getMyBusinessSystemRequests,
  BUSINESS_SYSTEM_CATEGORIES,
  type BusinessSystemRecord,
  type BusinessSystemCategory,
  type BusinessSystemApprovalStatus,
} from '../data/businessSystems';

const categoryGroups = [
  { id: "finance", name: "财务系统", color: "from-amber-500 to-orange-400" },
  { id: "hr", name: "人力系统", color: "from-blue-600 to-blue-400" },
  { id: "office", name: "综合系统", color: "from-violet-600 to-purple-400" },
  { id: "ops", name: "运行系统", color: "from-emerald-600 to-teal-400" },
  { id: "marketing", name: "营销系统", color: "from-pink-600 to-rose-400" },
];

const iconMap: Record<string, JSX.Element> = {
  "users": <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>,
  "briefcase": <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path></svg>,
  "graduation-cap": <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 10v6M12 3v18M6 10l6-3 6 3M2 16l10-5 10 5"></path></svg>,
  "award": <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="6"></circle><path d="M15.47 12.89 17 21H7l1.53-8.11"></path><path d="m9.7 15.8 2.3-2.3 2.3 2.3"></path></svg>,
  "building": <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="2" width="16" height="20" rx="2" ry="2"></rect><path d="M9 22v-4h6v4"></path><path d="M8 6h.01"></path><path d="M16 6h.01"></path><path d="M12 6h.01"></path><path d="M12 10h.01"></path><path d="M12 14h.01"></path><path d="M16 10h.01"></path><path d="M16 14h.01"></path><path d="M8 10h.01"></path><path d="M8 14h.01"></path></svg>,
  "plane": <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L8 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.8 2.8c.3.2.8.3 1.3.1l.5-.3c.4-.2.6-.6.5-1.1z"></path></svg>,
  "folder-open": <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 14 1.45-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.55 6a2 2 0 0 1-1.94 1.5H4a2 2 0 0 1-2-2V5c0-1.1.9-2 2-2h3.93a2 2 0 0 1 1.66.9l.82 1.2a2 2 0 0 0 1.66.9H18a2 2 0 0 1 2 2v2"></path></svg>,
  "message-square": <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>,
  "check-circle": <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>,
  "plane-departure": <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L8 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.8 2.8c.3.2.8.3 1.3.1l.5-.3c.4-.2.6-.6.5-1.1z"></path><path d="M15 10l5-3-5-3"></path></svg>,
  "wrench": <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 0-7.94 0z"></path><path d="M17.6 8.4a1 1 0 0 0-1.4 0l-1.6-1.6a1 1 0 0 0-1.4 0l-2.3 2.3a1 1 0 0 0 0 1.4l6.6 6.6a1 1 0 0 0 1.4 0l2.3-2.3a1 1 0 0 0 0-1.4z"></path><path d="M21 16a9 9 0 0 1-9 9 9 9 0 0 1-6-2.3L3 13"></path></svg>,
  "fuel": <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 22V8a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v14"></path><path d="M14 10h3a1 1 0 0 0 0-2h-3V5a1 1 0 0 0-2 0v3h-3"></path><path d="M5 17h8"></path><path d="M5 21h8"></path></svg>,
  "book-open": <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path></svg>,
  "file-check": <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"></path><polyline points="14 2 14 8 20 8"></polyline><path d="m9 15 2 2 4-4"></path></svg>,
  "network": <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><circle cx="12" cy="12" r="4"></circle><path d="m12 2 1.5 1.5"></path><path d="m12 20 1.5-1.5"></path><path d="m7.5 7.5 1.5 1.5"></path><path d="m16.5 16.5 1.5 1.5"></path><path d="m2 12 1.5 1.5"></path><path d="m20 12 1.5 1.5"></path><path d="m7.5 16.5-1.5 1.5"></path><path d="m16.5 7.5-1.5 1.5"></path></svg>,
  "clipboard-list": <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><path d="M12 11h4"></path><path d="M12 16h4"></path><path d="M8 11h.01"></path><path d="M8 16h.01"></path></svg>,
  "user-plus": <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><line x1="19" x2="19" y1="8" y2="14"></line><line x1="22" x2="16" y1="11" y2="11"></line></svg>,
  "settings": <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"></path><circle cx="12" cy="12" r="3"></circle></svg>,
  "database": <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"></ellipse><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"></path><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"></path></svg>,
  "dollar-sign": <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>,
  "shield": <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>,
  "layers": <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"></polygon><polyline points="2 17 12 22 22 17"></polyline><polyline points="2 12 12 17 22 12"></polyline></svg>,
  "shield-check": <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 12l2 2 4-4"></path><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>,
};

const emptyFormData = {
  name: '',
  iconUrl: '',
  url: '',
  category: 'hr' as BusinessSystemCategory,
};

/** 「我的申请」状态徽标样式 */
const requestStatusBadge: Record<BusinessSystemApprovalStatus, string> = {
  none: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400',
  pending: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400',
  approved: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400',
  rejected: 'bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400',
};

const requestStatusLabel: Record<BusinessSystemApprovalStatus, string> = {
  none: '已通过',
  pending: '待审批',
  approved: '已通过',
  rejected: '已驳回',
};

type ConfirmAction =
  | { type: 'discard' }
  | { type: 'withdraw'; id: number; name: string };

export default function Business() {
  const location = useLocation();
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showMyRequests, setShowMyRequests] = useState(false);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  /** 重新提交目标：我的申请里点击「重新提交」后进入申请弹框，预填原内容，提交时复用同 id */
  const [resubmitTarget, setResubmitTarget] = useState<BusinessSystemRecord | null>(null);
  const [iconPreview, setIconPreview] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState('all');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [formData, setFormData] = useState(emptyFormData);
  const [systems, setSystems] = useState<BusinessSystemRecord[]>(getBusinessSystems);
  const [myRequests, setMyRequests] = useState<BusinessSystemRecord[]>(
    () => getMyBusinessSystemRequests(MAIN_USER_NAME),
  );
  const [toast, setToast] = useState('');

  const showToast = (message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(''), 2600);
  };

  // 数据层订阅：申请提交 / 后台审批后两域实时同步
  useEffect(() => {
    const sync = () => {
      setSystems(getBusinessSystems());
      setMyRequests(getMyBusinessSystemRequests(MAIN_USER_NAME));
    };
    return subscribeBusinessSystems(sync);
  }, []);

  const searchTarget = (location.state as GlobalSearchNavigationState | null)?.globalSearch?.target;
  const highlightedSystemId = searchTarget?.type === 'route' && searchTarget.path === '/pc_client/business'
    ? Number(searchTarget.entityId)
    : null;

  useEffect(() => {
    if (highlightedSystemId == null) return;
    setSearchQuery('');
    setActiveCategory('all');
    window.setTimeout(() => {
      document.getElementById(`business-system-${highlightedSystemId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 100);
  }, [highlightedSystemId]);

  const visibleSystems = systems.filter(isSystemVisible);
  const filteredSystems = visibleSystems.filter(system =>
    system.name.toLowerCase().includes(searchQuery.toLowerCase()));

  const getCategorySystems = (categoryId: string) => {
    return filteredSystems.filter(s => s.category === categoryId);
  };

  const getCategoryCount = (categoryId: string) => {
    return visibleSystems.filter(s => s.category === categoryId).length;
  };

  const handleInputChange = (field: 'name' | 'url' | 'category', value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  // 图标上传走共享契约（utils/cardIcon）：类型 + 512KB 校验，与后台新增、工作门户卡片申请同一口径
  const handleIconUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const result = await readCardIconAsDataUrl(file);
    if (result.error) {
      showToast(result.error);
      e.target.value = '';
      return;
    }
    setIconPreview(result.dataUrl ?? null);
    setFormData(prev => ({ ...prev, iconUrl: result.dataUrl ?? '' }));
    e.target.value = '';
  };

  const handleRemoveIcon = () => {
    setIconPreview(null);
    setFormData(prev => ({ ...prev, iconUrl: '' }));
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const scrollToCategory = (categoryId: string) => {
    setActiveCategory(categoryId);
    if (categoryId === 'all') {
      contentRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const element = document.getElementById(`section-${categoryId}`);
    if (element && contentRef.current) {
      const headerOffset = 90;
      const elementPosition = element.getBoundingClientRect().top;
      const scrollTop = contentRef.current.scrollTop;
      const offsetPosition = elementPosition + scrollTop - headerOffset;
      contentRef.current.scrollTo({
        top: offsetPosition,
        behavior: 'smooth'
      });
    }
  };

  useEffect(() => {
    const content = contentRef.current;
    if (!content) return;

    const handleScroll = () => {
      const scrollTop = content.scrollTop;
      const categories = categoryGroups.map(cat => ({
        id: cat.id,
        element: document.getElementById(`section-${cat.id}`)
      }));

      for (let i = categories.length - 1; i >= 0; i--) {
        const cat = categories[i];
        if (cat.element && cat.element.offsetTop <= scrollTop + 90) {
          setActiveCategory(cat.id);
          return;
        }
      }
      setActiveCategory('all');
    };

    content.addEventListener('scroll', handleScroll);
    return () => content.removeEventListener('scroll', handleScroll);
  }, []);

  // ===== 申请表单：脏数据保护（CLIENT_INTERACTION_SURFACES §3.2） =====

  const isRequestDirty = Boolean(
    formData.name.trim() || formData.url.trim() || formData.iconUrl || formData.category !== emptyFormData.category,
  );

  const closeAddModal = () => {
    if (isRequestDirty) {
      setConfirmAction({ type: 'discard' });
      return;
    }
    resetAddModal();
  };

  const resetAddModal = () => {
    setShowAddModal(false);
    setFormData(emptyFormData);
    setIconPreview(null);
    setResubmitTarget(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  useEffect(() => {
    if (!showAddModal) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      // 「我的申请」弹窗叠在申请弹框上层时，Esc 不触发下层脏数据确认
      if (event.key === 'Escape' && !showMyRequests) closeAddModal();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showAddModal, isRequestDirty, showMyRequests]);

  const handleSubmit = () => {
    if (!formData.iconUrl) {
      showToast('请上传系统图标');
      return;
    }
    if (!isValidCardAddress(formData.url)) {
      showToast('跳转地址仅支持站内 /... 路径或合法 http/https 地址');
      return;
    }
    const isResubmit = resubmitTarget != null;
    const result = isResubmit
      ? resubmitBusinessSystemRequest(resubmitTarget!.id, {
        name: formData.name,
        category: formData.category,
        iconUrl: formData.iconUrl,
        url: formData.url,
      })
      : submitBusinessSystemRequest({
        name: formData.name,
        category: formData.category,
        iconUrl: formData.iconUrl || undefined,
        url: formData.url,
      }, MAIN_USER_NAME);
    if (!result.ok) {
      showToast(result.error ?? '提交失败，请稍后重试');
      return;
    }
    resetAddModal();
    showToast(isResubmit ? '已重新提交，等待管理员审批' : '已提交，等待管理员审批');
  };

  const handleWithdraw = (record: BusinessSystemRecord) => {
    setConfirmAction({ type: 'withdraw', id: record.id, name: record.name });
  };

  /** 重新提交：进入申请弹框并预填原申请内容，用户可修改后再次提交（不再弹二次确认，弹框本身即确认步骤） */
  const handleResubmit = (record: BusinessSystemRecord) => {
    setFormData({ name: record.name, iconUrl: record.iconUrl ?? '', url: record.url ?? '', category: record.category });
    setIconPreview(record.iconUrl ?? null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setResubmitTarget(record);
    setShowMyRequests(false);
    setShowAddModal(true);
  };

  const runConfirmAction = () => {
    if (!confirmAction) return;
    if (confirmAction.type === 'discard') {
      resetAddModal();
    } else if (confirmAction.type === 'withdraw') {
      withdrawBusinessSystemRequest(confirmAction.id);
      showToast('已撤回申请');
    }
    setConfirmAction(null);
  };

  const confirmContent = (() => {
    if (!confirmAction) return null;
    if (confirmAction.type === 'discard') {
      return {
        title: '放弃填写',
        message: '当前填写内容尚未提交，放弃后将不会保留本次填写的信息。',
        confirmLabel: '放弃填写',
      };
    }
    return {
      title: '撤回申请',
      message: `确定撤回对「${confirmAction.name}」的申请吗？撤回后该申请记录将被删除。`,
      confirmLabel: '撤回',
    };
  })();

  return (
      <div className="h-full flex flex-col bg-slate-50 dark:bg-gray-900">
        {/* 内联工具栏 — 搜索 + 新增/我的申请 + 分类筛选 */}
        <div className="shrink-0 bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm border-b border-gray-200/60 dark:border-gray-700/60">
          <div className="px-6 py-3 flex items-center justify-between gap-4">
            <div className="relative flex-1 max-w-xs">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search size={16} className="text-slate-400 dark:text-slate-500" />
              </div>
              <input
                type="text"
                placeholder="搜索系统名称..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-slate-100 dark:bg-gray-700 border-0 rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-400/30 focus:bg-white dark:focus:bg-gray-700 transition-all"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowAddModal(true)}
                className="flex items-center gap-2 px-4 py-2 bg-theme-600 text-white rounded-xl hover:bg-theme-700 transition-colors shadow-sm whitespace-nowrap"
              >
                <Plus size={16} />
                <span className="text-sm font-medium">我要增加业务系统入口</span>
              </button>
            </div>
          </div>
          <div className="px-6 pb-3 flex gap-2 overflow-x-auto scrollbar-hide">
            <button
              onClick={() => scrollToCategory('all')}
              className={`flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-all whitespace-nowrap ${
                activeCategory === 'all'
                  ? 'bg-theme-600 text-white shadow-lg shadow-theme-600/30'
                  : 'bg-slate-100 dark:bg-gray-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-gray-600'
              }`}
            >
              全部
            </button>
            {categoryGroups.map(cat => (
              <button
                key={cat.id}
                onClick={() => scrollToCategory(cat.id)}
                className={`flex-shrink-0 flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all whitespace-nowrap ${
                  activeCategory === cat.id
                    ? `bg-gradient-to-r ${cat.color} text-white shadow-lg`
                    : 'bg-slate-100 dark:bg-gray-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-gray-600'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${activeCategory === cat.id ? 'bg-white/70' : cat.color.replace('from-', 'bg-').split(' ')[0]}`}></span>
                <span>{cat.name}</span>
                <span className={`text-xs px-1.5 py-0.5 rounded-full ${activeCategory === cat.id ? 'bg-white/20' : 'bg-slate-200 dark:bg-gray-600'}`}>
                  {getCategoryCount(cat.id)}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div ref={contentRef} className="flex-1 overflow-y-auto px-6 py-6">
          {categoryGroups.map((cat) => {
            const categorySystems = getCategorySystems(cat.id);
            if (categorySystems.length === 0) return null;
            return (
              <section key={cat.id} id={`section-${cat.id}`} className="mb-8 sm:mb-10 lg:mb-12 scroll-mt-24 sm:scroll-mt-28 lg:scroll-mt-32">
                <div className="flex items-center gap-3 sm:gap-4 mb-4 sm:mb-6">
                  <div className={`w-10 h-10 sm:w-12 lg:w-12 rounded-2xl bg-gradient-to-br ${cat.color} flex items-center justify-center text-white shadow-lg`}>
                    <Hexagon size={20} className="sm:hidden" />
                    <Hexagon size={22} className="hidden sm:block" />
                  </div>
                  <div>
                    <h2 className="text-base sm:text-lg lg:text-xl font-bold text-slate-900 dark:text-white">{cat.name}</h2>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">{categorySystems.length} 个系统</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
                  {categorySystems.map((system) => (
                    <div
                      key={system.id}
                      id={`business-system-${system.id}`}
                      className={`group relative bg-white dark:bg-gray-800 rounded-xl sm:rounded-2xl p-4 sm:p-5 border hover:border-theme-400 hover:shadow-xl hover:shadow-theme-200/50 transition-all duration-300 cursor-pointer overflow-hidden ${highlightedSystemId === system.id ? 'border-amber-400 ring-2 ring-amber-300 ring-offset-2' : 'border-slate-200/60 dark:border-gray-700'}`}
                    >
                      <div className="absolute inset-0 bg-gradient-to-br from-theme-50/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

                      <div className="relative flex items-center gap-3 sm:gap-4">
                        <div className={`relative w-11 h-11 sm:w-13 sm:h-13 ${system.color} rounded-xl sm:rounded-2xl flex items-center justify-center text-white shadow-md group-hover:scale-105 group-hover:shadow-lg transition-all duration-300 overflow-hidden flex-shrink-0`}>
                          {system.iconUrl ? (
                            <img src={system.iconUrl} alt="" className="w-full h-full object-cover" />
                          ) : (
                            iconMap[system.icon] || <Hexagon size={22} />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-slate-900 dark:text-white group-hover:text-theme-600 transition-colors truncate text-sm sm:text-base lg:text-lg">
                            {system.name}
                          </h3>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}

          {filteredSystems.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16 sm:py-20 lg:py-24">
              <div className="w-16 h-16 sm:w-20 sm:h-20 lg:w-24 lg:h-24 rounded-full bg-slate-100 dark:bg-gray-700 flex items-center justify-center mb-4 sm:mb-6">
                <Search size={32} className="text-slate-300 dark:text-slate-500" />
              </div>
              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 font-medium">未找到匹配的系统</p>
              <button
                onClick={() => setSearchQuery('')}
                className="mt-3 sm:mt-4 text-sm sm:text-base text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 font-medium"
              >
                清除搜索条件
              </button>
            </div>
          )}
        </div>

        {/* 申请新增业务系统（样式对齐工作门户申请弹框：max-w-xl 圆角白卡；右上角「我的申请」入口） */}
        {showAddModal && (
          <div
            data-requirement-id="client-business-system-request"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 px-4 py-6"
            onClick={(e) => { if (e.target === e.currentTarget) closeAddModal(); }}
          >
            <div className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-gray-800">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-gray-700 px-6 py-4 flex-shrink-0">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">申请新增业务系统</h2>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {resubmitTarget ? `正在重新提交「${resubmitTarget.name}」的申请，可修改内容后再次提交` : '提交后由管理员审批，通过后展示在业务系统页面'}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setShowMyRequests(true)}
                    className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-gray-700 dark:hover:text-slate-200 transition-colors"
                  >
                    <ClipboardList size={15} />
                    我的申请
                  </button>
                  <button onClick={closeAddModal} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-gray-700 dark:hover:text-slate-200 transition-colors">
                    <X size={20} />
                  </button>
                </div>
              </div>

              <div className="grid gap-4 p-6 sm:grid-cols-2 overflow-y-auto">
                <label className="sm:col-span-2">
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-300">系统名称<span className="text-red-500"> *</span></span>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => handleInputChange('name', e.target.value)}
                    placeholder="请输入系统名称"
                    className="mt-2 w-full rounded-xl border border-slate-200 dark:border-gray-600 bg-slate-50 dark:bg-gray-700 px-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-400/30 focus:border-slate-300 dark:focus:border-gray-500 transition-all"
                  />
                </label>

                <div className="sm:col-span-2">
                  <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    系统图标<span className="text-red-500"> *</span>
                    <span className="ml-1 text-xs font-normal text-slate-400 dark:text-slate-500">（PNG / JPEG / WebP，≤512KB，建议尺寸 60px*60px）</span>
                  </div>
                  {iconPreview ? (
                    <div className="relative mt-2 inline-block">
                      <img src={iconPreview} alt="图标预览" className="h-16 w-16 rounded-xl border border-slate-200 dark:border-gray-600 object-cover" />
                      <button
                        type="button"
                        onClick={handleRemoveIcon}
                        className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full border border-slate-300 dark:border-gray-500 bg-white dark:bg-gray-700 text-slate-500 hover:border-red-400 hover:text-red-500"
                      ><X size={12} /></button>
                    </div>
                  ) : (
                    <label className="mt-2 flex h-16 w-16 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 dark:border-gray-600 bg-slate-50 dark:bg-gray-700 hover:border-slate-300 dark:hover:border-gray-500">
                      <Plus size={16} className="text-slate-400" />
                      <span className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">上传图片</span>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept={CARD_ICON_ACCEPT_ATTR}
                        onChange={handleIconUpload}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>

                <label>
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-300">所属领域<span className="text-red-500"> *</span></span>
                  <select
                    value={formData.category}
                    onChange={(e) => handleInputChange('category', e.target.value)}
                    className="mt-2 w-full cursor-pointer appearance-none rounded-xl border border-slate-200 dark:border-gray-600 bg-slate-50 dark:bg-gray-700 px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-400/30 focus:border-slate-300 dark:focus:border-gray-500 transition-all"
                  >
                    {BUSINESS_SYSTEM_CATEGORIES.map(cat => (
                      <option key={cat.id} value={cat.id}>{cat.name}</option>
                    ))}
                  </select>
                </label>

                <label>
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-300">跳转地址<span className="text-red-500"> *</span></span>
                  <input
                    type="text"
                    value={formData.url}
                    onChange={(e) => handleInputChange('url', e.target.value)}
                    placeholder="请输入系统访问地址"
                    className="mt-2 w-full rounded-xl border border-slate-200 dark:border-gray-600 bg-slate-50 dark:bg-gray-700 px-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-400/30 focus:border-slate-300 dark:focus:border-gray-500 transition-all"
                  />
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 dark:border-gray-700 bg-slate-50 dark:bg-gray-800 px-6 py-4 flex-shrink-0">
                <button
                  onClick={closeAddModal}
                  className="rounded-lg border border-slate-200 dark:border-gray-600 bg-white dark:bg-transparent px-5 py-2 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-gray-700 transition-colors"
                >
                  取消
                </button>
                <button
                  onClick={handleSubmit}
                  disabled={!formData.name.trim() || !formData.url.trim() || !formData.iconUrl}
                  className="rounded-lg bg-slate-900 dark:bg-slate-600 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:hover:bg-slate-500 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                >
                  提交申请
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 我的申请记录 */}
        {showMyRequests && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4">
            <div className="absolute inset-0 bg-slate-900/60" onClick={() => setShowMyRequests(false)} />
            <div className="relative bg-white dark:bg-gray-800 w-full h-full sm:h-auto sm:w-full sm:max-w-lg sm:max-h-[85vh] sm:rounded-2xl sm:mx-4 shadow-2xl overflow-hidden flex flex-col">
              <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-slate-100 dark:border-gray-700 flex-shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 sm:w-10 sm:h-10 bg-slate-100 dark:bg-gray-700 rounded-xl flex items-center justify-center">
                    <ClipboardList size={20} className="text-slate-600 dark:text-slate-300" />
                  </div>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">我的申请</h2>
                </div>
                <button onClick={() => setShowMyRequests(false)} className="p-2 hover:bg-slate-100 dark:hover:bg-gray-700 rounded-lg transition-colors">
                  <X size={20} className="text-slate-500 dark:text-slate-400" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5 space-y-3">
                {myRequests.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <div className="w-14 h-14 bg-slate-100 dark:bg-gray-700 rounded-2xl flex items-center justify-center mb-3">
                      <ClipboardList size={26} className="text-slate-300 dark:text-slate-500" />
                    </div>
                    <p className="text-sm text-slate-500 dark:text-slate-400">暂无申请记录</p>
                    <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">提交新增业务系统申请后，可在这里查看审批进度</p>
                  </div>
                )}
                {myRequests.map(record => (
                  <div
                    key={record.id}
                    className="border border-slate-200 dark:border-gray-700 rounded-xl p-4 bg-white dark:bg-gray-800"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className={`w-9 h-9 ${record.color} rounded-lg flex items-center justify-center text-white flex-shrink-0 overflow-hidden`}>
                          {record.iconUrl ? (
                            <img src={record.iconUrl} alt="" className="w-full h-full object-cover" />
                          ) : (
                            iconMap[record.icon] || <Hexagon size={18} />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{record.name}</p>
                          <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">提交时间：{record.submittedAt ?? '-'}</p>
                        </div>
                      </div>
                      <span className={`flex-shrink-0 text-xs px-2 py-1 rounded-full font-medium ${requestStatusBadge[record.approvalStatus]}`}>
                        {requestStatusLabel[record.approvalStatus]}
                      </span>
                    </div>

                    {record.approvalStatus === 'rejected' && record.rejectReason && (
                      <div className="mt-3 px-3 py-2 bg-red-50 dark:bg-red-500/10 border border-red-100 dark:border-red-500/20 rounded-lg">
                        <p className="text-xs text-red-600 dark:text-red-400">驳回原因：{record.rejectReason}</p>
                      </div>
                    )}
                    {record.approvedAt && record.approver && record.approvalStatus !== 'pending' && (
                      <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">审批人：{record.approver} · {record.approvedAt}</p>
                    )}

                    {record.approvalStatus === 'pending' && (
                      <div className="mt-3 flex justify-end">
                        <button
                          onClick={() => handleWithdraw(record)}
                          className="px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-gray-600 text-slate-600 dark:text-slate-300 rounded-lg hover:bg-slate-50 dark:hover:bg-gray-700 transition-colors"
                        >
                          撤回
                        </button>
                      </div>
                    )}
                    {record.approvalStatus === 'rejected' && (
                      <div className="mt-3 flex justify-end">
                        <button
                          onClick={() => handleResubmit(record)}
                          className="px-3 py-1.5 text-xs font-medium bg-slate-900 dark:bg-slate-700 text-white rounded-lg hover:bg-slate-800 dark:hover:bg-slate-600 transition-colors"
                        >
                          重新提交
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 二次确认弹窗（放弃填写 / 撤回 / 重新提交） */}
        {confirmAction && confirmContent && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-0 sm:p-4">
            <div className="absolute inset-0 bg-slate-900/50" onClick={() => setConfirmAction(null)} />
            <div className="relative bg-white dark:bg-gray-800 w-full sm:w-full sm:max-w-sm sm:rounded-2xl sm:mx-4 shadow-2xl overflow-hidden">
              <div className="px-5 py-5">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{confirmContent.title}</h3>
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">{confirmContent.message}</p>
              </div>
              <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-slate-100 dark:border-gray-700">
                <button
                  onClick={() => setConfirmAction(null)}
                  className="px-4 py-2 border border-slate-200 dark:border-gray-600 text-slate-600 dark:text-slate-300 rounded-lg hover:bg-slate-50 dark:hover:bg-gray-700 transition-colors text-sm font-medium"
                >
                  继续编辑
                </button>
                <button
                  onClick={runConfirmAction}
                  className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors text-sm font-medium"
                >
                  {confirmContent.confirmLabel}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 轻提示 */}
        {toast && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[70] px-4 py-2.5 bg-slate-900 dark:bg-gray-700 text-white text-sm rounded-xl shadow-lg">
            {toast}
          </div>
        )}
      </div>

  );
}
