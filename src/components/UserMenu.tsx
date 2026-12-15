import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { User, Settings, LogOut, Shield, Download, CircleHelp, X } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { MAIN_USER_AVATAR, MAIN_USER_NAME } from "../data/people";
import { createFeedbackPageContext, saveFeedbackPageContext } from "../utils/feedbackPageContext";
import { usePrototypeSessionStore } from "../store/prototypeSessionStore";
import { CLIENT_INSTALLER_NAME, CLIENT_LATEST_VERSION } from "../constants/clientVersion";

interface MenuItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  path?: string;
  action?: () => void;
  divider?: boolean;
  children?: MenuItem[];
}

interface UserMenuProps {
  collapsed?: boolean;
  feedbackPageTitle?: string;
}

export function UserMenu({ collapsed = false, feedbackPageTitle = '' }: UserMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [toast, setToast] = useState('');
  const [rowWidth, setRowWidth] = useState<number | null>(null);
  const [pillHover, setPillHover] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const logoutChannel = usePrototypeSessionStore(state => state.logoutChannel);

  /* 侧栏拖拽缩放适配：宽度不足以完整展示名字时隐藏名字，头像始终等比缩小（保持正方形，不压缩变形） */
  const AVATAR_MAX = 40;
  const AVATAR_MIN = 24;
  const PILL_TEXT_WIDTH = 58;   // 「新版本」胶囊按钮近似宽度
  const PILL_ICON_WIDTH = 28;   // 收窄后图标态按钮宽度
  const ROW_GAP_WIDTH = 6;      // 行内 gap-1.5
  const AVATAR_BUTTON_PAD = 8;  // 头像按钮 p-1 左右内边距合计
  const showName = !collapsed && (rowWidth === null || rowWidth >= 176);
  const showPill = collapsed || rowWidth === null || rowWidth >= AVATAR_BUTTON_PAD + AVATAR_MIN + ROW_GAP_WIDTH + PILL_ICON_WIDTH;
  const pillIconMode = collapsed || (!!rowWidth && rowWidth < 120);
  const pillWidth = pillIconMode ? PILL_ICON_WIDTH : PILL_TEXT_WIDTH;
  const avatarSize = collapsed
    ? 36
    : showName
      ? AVATAR_MAX
      : Math.max(
          AVATAR_MIN,
          Math.min(AVATAR_MAX, (rowWidth ?? AVATAR_MAX) - AVATAR_BUTTON_PAD - (showPill ? ROW_GAP_WIDTH + pillWidth : 0))
        );
  const tightLayout = !collapsed && !showName;

  useEffect(() => {
    const el = rowRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(entries => {
      for (const entry of entries) setRowWidth(entry.contentRect.width);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // 「新版本」入口：悬浮展示最新版本号，点击开始下载安装包（原型以 toast 提示模拟下载）
  const handleNewVersionDownload = () => {
    setToast(`开始下载新版本安装包 ${CLIENT_INSTALLER_NAME}`);
    window.setTimeout(() => setToast(''), 2200);
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const menuItems: MenuItem[] = [
    {
      id: "profile",
      label: "个人信息",
      icon: <User size={16} />,
      path: "/pc_client/profile"
    },
    {
      id: "download",
      label: "下载应用",
      icon: <Download size={16} />,
      path: "/download"
    },
    {
      id: "help-feedback",
      label: "帮助与反馈",
      icon: <CircleHelp size={16} />,
      path: "/pc_client/help-feedback"
    },
    { id: "divider1", label: "", icon: null, divider: true },
    {
      id: "settings",
      label: "系统设置",
      icon: <Settings size={16} />,
      path: "/pc_client/settings"
    },
    {
      id: "admin",
      label: "管理后台",
      icon: <Shield size={16} />,
      path: "/admin"
    },
    { id: "divider2", label: "", icon: null, divider: true },
    {
      id: "logout",
      label: "退出登录",
      icon: <LogOut size={16} />,
      action: () => setConfirmLogout(true)
    },
  ];

  const handleMenuClick = (item: MenuItem) => {
    setIsOpen(false);
    if (item.id === 'help-feedback' && item.path) {
      if (!location.pathname.includes('/help-feedback')) {
        const context = createFeedbackPageContext(feedbackPageTitle, `${location.pathname}${location.search}`, 'PC_CLIENT');
        saveFeedbackPageContext(context);
        navigate(item.path, { state: { feedbackPageContext: context, feedbackOrigin: { source: 'PC客户端用户菜单', clientKind: 'PC_CLIENT' } } });
      } else {
        navigate(item.path);
      }
      return;
    }
    if (item.action) {
      item.action();
    }
    if (item.path) {
      navigate(item.path);
    }
  };

  return (
    <div className="relative" ref={menuRef}>
      <div ref={rowRef} className={collapsed ? 'flex flex-col items-center gap-2' : 'flex items-center gap-1.5'}>
        {/* 头像按钮 */}
        <button
          onClick={() => setIsOpen(!isOpen)}
          className={`flex items-center rounded-lg hover:bg-white/10 transition-colors ${collapsed ? 'justify-center p-1' : tightLayout ? 'flex-shrink-0 justify-center p-1' : 'min-w-0 flex-1 gap-2 p-2'}`}
        >
          <img
            src={MAIN_USER_AVATAR}
            alt="用户头像"
            style={{ width: avatarSize, height: avatarSize }}
            className="flex-shrink-0 cursor-pointer rounded-lg border-0 object-cover transition-opacity hover:opacity-90"
          />
          {showName && <span className="hidden truncate text-lg font-bold text-black md:block dark:text-white">{MAIN_USER_NAME}</span>}
        </button>

        {/* 新版本入口：悬浮展示版本号，点击开始下载安装包；空间不足时收缩为图标，再不足时隐藏 */}
        {showPill && (
          <div
            ref={pillRef}
            className="relative flex-shrink-0"
            onMouseEnter={() => setPillHover(true)}
            onMouseLeave={() => setPillHover(false)}
          >
            <button
              type="button"
              onClick={handleNewVersionDownload}
              aria-label={`下载新版本安装包，最新版本 ${CLIENT_LATEST_VERSION}`}
              style={pillIconMode ? { width: PILL_ICON_WIDTH, height: PILL_ICON_WIDTH } : undefined}
              className={`flex shrink-0 items-center justify-center rounded-full bg-theme-600 text-white shadow-sm transition-colors hover:bg-theme-700 ${pillIconMode ? '' : 'h-7 px-2.5'}`}
            >
              {pillIconMode ? <Download size={14} /> : <span className="text-xs font-medium leading-none">新版本</span>}
            </button>
          </div>
        )}
      </div>

      {/* 版本号气泡：portal 渲染到 body，不受导航栏 overflow-hidden 宽度裁剪 */}
      {pillHover && showPill && pillRef.current && createPortal(
        (() => {
          const rect = pillRef.current!.getBoundingClientRect();
          const style = pillIconMode
            ? { left: rect.right + 8, top: rect.top + rect.height / 2, transform: 'translateY(-50%)' }
            : { left: rect.left + rect.width / 2, top: rect.bottom + 6, transform: 'translateX(-50%)' };
          return (
            <div
              className="pointer-events-none fixed z-[70] whitespace-nowrap rounded-lg bg-gray-900 px-2.5 py-1.5 text-xs text-white shadow-lg"
              style={style}
            >
              最新版本 v{CLIENT_LATEST_VERSION}
            </div>
          );
        })(),
        document.body
      )}

      {/* 下拉菜单 */}
      {isOpen && (
        <div className="fixed mt-2 w-72 bg-white dark:bg-gray-800 rounded-xl shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden z-[65]" style={{
          top: collapsed ? (menuRef.current?.getBoundingClientRect().top || 0) : (menuRef.current?.getBoundingClientRect().bottom || 0) + 8,
          left: collapsed ? (menuRef.current?.getBoundingClientRect().right || 0) + 8 : (menuRef.current?.getBoundingClientRect().left || 0)
        }}>
          {/* 用户信息头部 */}
          <div className="p-4 bg-gradient-to-r from-pink-500 to-purple-600">
            <div className="flex items-center gap-3">
              <img
                src={MAIN_USER_AVATAR}
                alt="用户头像"
                className="w-12 h-12 rounded-full border-2 border-white"
              />
              <div>
                <div className="font-bold text-white">{MAIN_USER_NAME}</div>
                <div className="text-xs text-white/80">信息管理部 · 高级工程师</div>
              </div>
            </div>
          </div>

          {/* 菜单列表 */}
          <div className="py-2">
            {menuItems.map((item) => (
              item.divider ? (
                <div key={item.id} className="h-px bg-gray-200 dark:bg-gray-700 my-2" />
              ) : (
                <button
                  key={item.id}
                  data-requirement-id={item.id === 'help-feedback' ? 'client-help-feedback-entry' : undefined}
                  onClick={() => handleMenuClick(item)}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                >
                  <span className="text-gray-500 dark:text-gray-400">{item.icon}</span>
                  <span className="flex-1 text-left">{item.label}</span>
                  {item.id === 'settings' && (
                    <span
                      title={`有新版本可更新：v${CLIENT_LATEST_VERSION}`}
                      aria-label={`有新版本可更新：v${CLIENT_LATEST_VERSION}`}
                      className="h-2 w-2 flex-shrink-0 rounded-full bg-red-500"
                    />
                  )}
                </button>
              )
            ))}
          </div>
        </div>
      )}

      {/* 下载提示 */}
      {toast && <div className="fixed left-1/2 top-20 z-[90] -translate-x-1/2 rounded-full bg-gray-900 px-4 py-2 text-sm font-medium text-white shadow-xl">{toast}</div>}

      {/* 退出登录确认弹窗：确认后清除客户端登录态并回到客户端未登录页 */}
      {confirmLogout && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/40 p-4" onMouseDown={event => { if (event.target === event.currentTarget) setConfirmLogout(false); }}>
          <div role="dialog" aria-modal="true" aria-label="退出登录" className="w-full max-w-sm rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">退出登录</h3>
              <button type="button" onClick={() => setConfirmLogout(false)} className="rounded-md p-1 text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700"><X size={18} /></button>
            </div>
            <p className="mt-3 text-sm leading-6 text-gray-500 dark:text-gray-400">退出后当前客户端将回到未登录状态，需要重新登录才能继续使用。</p>
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={() => setConfirmLogout(false)} className="rounded-lg border border-gray-200 dark:border-gray-600 px-4 py-2 text-sm text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700">取消</button>
              <button type="button" onClick={() => { setConfirmLogout(false); logoutChannel('client'); navigate('/pc_client', { replace: true }); }} className="rounded-lg bg-theme-600 px-4 py-2 text-sm font-medium text-white hover:bg-theme-700">确认退出</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
