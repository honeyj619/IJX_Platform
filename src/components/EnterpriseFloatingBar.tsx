import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Apple, BarChart3, ChevronRight, CircleHelp, Download, Mail, MessageSquare, Monitor, MoreHorizontal, Smartphone, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import FeedbackComposer from './FeedbackComposer';
import { createFeedbackPageContext } from '../utils/feedbackPageContext';
import { RUYI_ASSISTANT_AVATAR } from '../data/people';
import { createFeedbackRequestId, type FeedbackRecord } from '../data/feedback';

interface EnterpriseFloatingBarProps {
  /** 反馈表单反显的来源页面上下文（标题+路径） */
  pageContext: { title: string; path: string };
  /** 提交成功回调（默认面板内展示成功态） */
  onFeedbackSubmitted?: (record: FeedbackRecord) => void;
}

const COLLAPSE_KEY = 'ijx-floating-bar-collapsed-v1';

/** 装饰二维码色块索引（与下载页保持同一视觉，原型阶段不编码真实地址） */
const QR_FILLED_INDEXES = [0, 1, 2, 5, 10, 11, 12, 4, 9, 14, 20, 21, 22, 19, 24, 6, 8, 16, 18];

/** PC 客户端安装包信息（与后台版本管理保持一致：Windows 1.1.0 EXE / macOS 1.0.0 DMG） */
const PC_CLIENTS: Array<{ id: string; name: string; version: string; packageType: string; supportedOS: string; Icon: typeof Monitor }> = [
  { id: 'windows', name: 'Windows 客户端', version: '1.1.0', packageType: 'EXE', supportedOS: 'Windows 10/11', Icon: Monitor },
  { id: 'macos', name: 'macOS 客户端', version: '1.0.0', packageType: 'DMG', supportedOS: 'macOS 12+', Icon: Apple },
];

/** 读取折叠状态（默认展开） */
const readCollapsed = (): boolean => {
  try {
    return window.localStorage.getItem(COLLAPSE_KEY) === '1';
  } catch {
    return false;
  }
};

/**
 * 企业门户右侧固定悬浮栏（通用组件）：
 * IT提报 / 快捷入口 / 帮助与反馈（弹框，不跳转）/ 如意助手。
 * 支持折叠（状态保存在当前浏览器）；企业门户 tab 与 PC Web 门户（含通讯录页）共用。
 */
export default function EnterpriseFloatingBar({ pageContext, onFeedbackSubmitted }: EnterpriseFloatingBarProps) {
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState<boolean>(readCollapsed);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [submitted, setSubmitted] = useState<FeedbackRecord | null>(null);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [downloadCardTop, setDownloadCardTop] = useState<number | null>(null);
  const [toast, setToast] = useState('');
  const requestIdRef = useRef(createFeedbackRequestId('pcweb-floating'));
  const closeTimerRef = useRef<number | undefined>(undefined);
  const toastTimerRef = useRef<number | undefined>(undefined);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const downloadButtonRef = useRef<HTMLButtonElement | null>(null);

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    setDownloadOpen(false);
    try {
      window.localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0');
    } catch { /* 存储失败不影响交互 */ }
  };

  const openFeedback = () => {
    setSubmitted(null);
    setFeedbackOpen(true);
  };

  const handleSubmit = (record: FeedbackRecord) => {
    requestIdRef.current = createFeedbackRequestId('pcweb-floating');
    if (onFeedbackSubmitted) {
      onFeedbackSubmitted(record);
      setFeedbackOpen(false);
      return;
    }
    setFeedbackOpen(false);
    setSubmitted(record);
  };

  /** 悬浮展开下载卡片（仅悬浮触发，移出后延迟收起，允许穿过按钮与卡片的间隙） */
  const openDownloadCard = () => {
    window.clearTimeout(closeTimerRef.current);
    setDownloadOpen(true);
  };

  const scheduleCloseDownloadCard = () => {
    window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => setDownloadOpen(false), 180);
  };

  const showToast = (message: string) => {
    setToast(message);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(''), 2200);
  };

  /** 卡片垂直居中对齐到「客户端下载」按钮 */
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const button = downloadButtonRef.current;
    if (!stage || !button) return;
    const offset = button.getBoundingClientRect().top - stage.getBoundingClientRect().top + button.offsetHeight / 2;
    setDownloadCardTop(Math.round(offset));
  }, [collapsed, downloadOpen]);

  useEffect(() => () => {
    window.clearTimeout(closeTimerRef.current);
    window.clearTimeout(toastTimerRef.current);
  }, []);

  const downloadCardVisible = downloadOpen && !collapsed;

  return (
    <>
      <div
        ref={stageRef}
        className="fixed right-0 top-1/2 z-30 -translate-y-1/2"
        data-requirement-id="custom-20261202-002"
      >
        <div
          className="flex flex-col overflow-hidden rounded-l-xl bg-white shadow-lg dark:bg-gray-800"
          data-requirement-id="enterprise-floating-bar"
        >
          {/* IT提报 */}
          <div className="bg-pink-700 p-2 text-white">
            <div className="flex flex-col items-center gap-1">
              <div className="flex h-6 w-6 items-center justify-center rounded bg-white/20">
                <MessageSquare size={14} />
              </div>
              <span className="text-xs font-medium">IT提报</span>
            </div>
          </div>

          {/* 折叠态：仅一个展开按钮 */}
          {collapsed ? (
            <button type="button" onClick={toggleCollapsed} title="展开悬浮栏" className="flex h-10 w-10 items-center justify-center text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700">
              <ChevronRight size={18} />
            </button>
          ) : (
            <div className="flex flex-col items-center gap-1 p-2">
              <button
                type="button"
                onClick={openFeedback}
                className="flex w-10 flex-col items-center gap-0.5 rounded-lg py-1.5 text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700"
                title="帮助与反馈：反馈当前页面或查看我的反馈"
                data-requirement-id="custom-20261029-002"
              >
                <CircleHelp size={18} />
                <span className="text-[10px] leading-3">反馈</span>
              </button>
              <button type="button" className="flex h-10 w-10 items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700" title="更多">
                <MoreHorizontal size={18} />
              </button>
              <button type="button" className="flex h-10 w-10 items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700" title="邮件">
                <Mail size={18} />
              </button>
              <button
                ref={downloadButtonRef}
                type="button"
                onClick={() => navigate('/download')}
                onMouseEnter={openDownloadCard}
                onMouseLeave={scheduleCloseDownloadCard}
                className={`flex h-10 w-10 items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700 ${downloadCardVisible ? 'bg-gray-100 dark:bg-gray-700' : ''}`}
                title="客户端下载"
              >
                <Smartphone size={18} />
              </button>
              <button type="button" className="flex h-10 w-10 items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700" title="数据看板">
                <BarChart3 size={18} />
              </button>
              {/* 折叠按钮 */}
              <button type="button" onClick={toggleCollapsed} title="收起悬浮栏" className="flex h-7 w-10 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-700">
                <ChevronRight size={16} className="rotate-180" />
              </button>
            </div>
          )}

          {/* 如意助手悬浮 */}
          <div className="border-t border-gray-100 p-2 dark:border-gray-700">
            <div className="relative flex flex-col items-center">
              <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-cyan-400 to-blue-500">
                <img src={RUYI_ASSISTANT_AVATAR} alt="如意助手" className="h-full w-full" />
              </div>
              <span className="mt-0.5 text-[10px] text-pink-500">如意助手</span>
            </div>
          </div>
        </div>

        {/* 客户端下载悬浮卡片：渲染在 overflow-hidden 容器之外，左列扫码 App、右列 PC 客户端 */}
        <div
          className={`absolute right-full mr-3 w-[440px] max-w-[calc(100vw-88px)] rounded-xl bg-white p-4 shadow-2xl ring-1 ring-black/5 transition-all duration-150 dark:bg-gray-800 dark:ring-white/10 ${
            downloadCardVisible
              ? 'visible translate-x-0 opacity-100'
              : 'pointer-events-none invisible translate-x-1 opacity-0'
          }`}
          style={{ top: downloadCardTop ?? '50%' }}
          onMouseEnter={openDownloadCard}
          onMouseLeave={scheduleCloseDownloadCard}
          aria-hidden={!downloadCardVisible}
        >
          {/* 过渡热区：覆盖悬浮栏内边距 + 12px 间隙，斜向切换时不打断悬浮 */}
          <span className="absolute -right-5 top-0 h-full w-5" aria-hidden="true" />
          <div className="grid grid-cols-[132px_1px_minmax(0,1fr)] gap-4">
            {/* 左列：手机 App 扫码 */}
            <div className="flex flex-col items-center">
              <span className="mb-2 text-[11px] font-medium text-gray-400 dark:text-gray-500">手机 App</span>
              <button
                type="button"
                onClick={() => navigate('/download')}
                aria-label="扫码或点击进入下载页"
                className="rounded-lg bg-white p-1.5 ring-1 ring-gray-200 transition-shadow hover:shadow-md dark:ring-gray-600"
              >
                <div className="grid h-[120px] w-[120px] grid-cols-5 grid-rows-5 gap-1">
                  {Array.from({ length: 25 }).map((_, index) => (
                    <span key={index} className={`${QR_FILLED_INDEXES.includes(index) ? 'bg-gray-950' : 'bg-gray-100'} rounded-[2px]`} />
                  ))}
                </div>
              </button>
              <p className="mt-2 text-center text-[11px] text-gray-500 dark:text-gray-400">扫码下载 i吉祥 App</p>
              <p className="mt-0.5 text-center text-[10px] text-gray-400 dark:text-gray-500">v3.4.2 · 106.6 MB</p>
            </div>

            <div className="w-px bg-gray-100 dark:bg-gray-700" />

            {/* 右列：PC 客户端 */}
            <div className="min-w-0">
              <span className="text-[11px] font-medium text-gray-400 dark:text-gray-500">PC 客户端</span>
              <div className="mt-2 space-y-0.5">
                {PC_CLIENTS.map(({ id, name, version, packageType, supportedOS, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => showToast(`${name}安装包准备中，请稍后再试`)}
                    className="group flex w-full items-center gap-2.5 rounded-lg p-2 text-left transition-colors hover:bg-gray-50 dark:hover:bg-gray-700/60"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-300">
                      <Icon size={16} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium text-gray-800 dark:text-gray-100">{name}</span>
                      <span className="block truncate text-[11px] text-gray-400 dark:text-gray-500">v{version} · {packageType} · {supportedOS}</span>
                    </span>
                    <Download size={15} className="shrink-0 text-gray-300 transition-colors group-hover:text-theme-600 dark:text-gray-500 dark:group-hover:text-theme-400" />
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[10px] leading-4 text-gray-400 dark:text-gray-500">安装包下载能力上线前先展示版本信息</p>
            </div>
          </div>
          <div className="mt-3 border-t border-gray-100 pt-2 dark:border-gray-700">
            <button type="button" onClick={() => navigate('/download')} className="text-[11px] font-medium text-theme-600 hover:underline dark:text-theme-400">
              全部版本与更新说明 ›
            </button>
          </div>
        </div>
      </div>

      {/* 帮助与反馈弹框（画面居中，不跳转、保留当前页面） */}
      {feedbackOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-4" onMouseDown={event => { if (event.target === event.currentTarget) setFeedbackOpen(false); }}>
          <div role="dialog" aria-modal="true" aria-label="帮助与反馈" className="flex max-h-[86vh] w-[min(760px,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
            <div className="flex items-center border-b border-gray-100 px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">帮助与反馈</h2>
                <p className="mt-0.5 text-xs text-gray-400">页面和客户端环境将自动随反馈提交</p>
              </div>
              <button type="button" onClick={() => setFeedbackOpen(false)} className="ml-auto rounded-md p-1.5 text-gray-400 hover:bg-gray-100"><X size={19} /></button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
              <FeedbackComposer
                source="PC Web悬浮栏"
                clientKind="PC_WEB"
                pageContext={createFeedbackPageContext(pageContext.title, pageContext.path, 'PC_WEB', 'web')}
                onCancel={() => setFeedbackOpen(false)}
                onSubmitted={handleSubmit}
              />
            </div>
          </div>
        </div>
      )}

      {/* 提交成功（提供查看详情 / 继续浏览） */}
      {submitted && !feedbackOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-4">
          <div className="rounded-lg border border-emerald-200 bg-white p-5 shadow-2xl">
            <h3 className="text-sm font-semibold text-emerald-800">反馈已提交</h3>
            <p className="mt-2 text-sm leading-6 text-emerald-700">我们已收到你的反馈（{submitted.feedbackNo}），可在“我的反馈”中查看处理进度。</p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setSubmitted(null)} className="rounded-md border border-gray-200 px-4 py-2 text-sm text-gray-600 hover:bg-gray-50">继续浏览</button>
              <button type="button" onClick={() => navigate(`/pc_client/help-feedback/${submitted.id}`)} className="rounded-md bg-theme-600 px-4 py-2 text-sm font-semibold text-white hover:bg-theme-700">查看反馈详情</button>
            </div>
          </div>
        </div>
      )}

      {/* 安装包提示 */}
      {toast && (
        <div className="fixed bottom-8 left-1/2 z-[80] -translate-x-1/2 rounded bg-gray-900 px-4 py-2 text-sm text-white shadow-xl">{toast}</div>
      )}
    </>
  );
}
