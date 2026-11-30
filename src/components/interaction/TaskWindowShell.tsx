import { useEffect, useState, type ReactNode } from 'react';
import { Copy, Minus, Square, X } from 'lucide-react';

interface TaskWindowShellProps {
  title: string;
  children: ReactNode;
  isDirty: boolean;
  onClose: () => void;
}

export default function TaskWindowShell({ title, children, isDirty, onClose }: TaskWindowShellProps) {
  const [maximized, setMaximized] = useState(false);

  useEffect(() => { document.title = `${title} - i吉祥`; }, [title]);
  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div className="task-window-stage text-[#303133] dark:text-[#e5eaf3]">
      <section className={`task-window-frame ${maximized ? 'task-window-frame--maximized' : ''}`} aria-label={`${title}任务窗口`}>
        <header className="task-window-titlebar flex h-14 shrink-0 items-center pl-5">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <span className="flex h-5 w-5 items-center justify-center rounded bg-theme-600 text-[11px] font-semibold text-white" aria-hidden="true">吉</span>
            <h1 className="truncate text-base font-semibold">{title}</h1>
          </div>
          <div className="flex h-full items-stretch" aria-label="窗口控制">
            <button type="button" disabled title="最小化由真实客户端提供" className="task-window-control flex w-12 cursor-not-allowed items-center justify-center opacity-45"><Minus size={14} /></button>
            <button type="button" onClick={() => setMaximized((value) => !value)} title={maximized ? '还原窗口' : '最大化窗口'} aria-pressed={maximized} className="task-window-control flex w-12 items-center justify-center">{maximized ? <Copy size={13} /> : <Square size={12} />}</button>
            <button type="button" onClick={onClose} title="关闭窗口" className="task-window-control task-window-control--close flex w-12 items-center justify-center"><X size={16} /></button>
          </div>
        </header>
        <main className="min-h-0 flex-1 p-2">{children}</main>
      </section>
    </div>
  );
}
