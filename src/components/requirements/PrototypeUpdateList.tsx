import { useEffect, useState } from 'react';
import { prototypeUpdateHistory, type PrototypeUpdate } from '../../data/prototypeUpdateHistory';

const API_PATH = '/__ijx/prototype-updates';
const fieldClass = 'w-full min-w-0 rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-sm focus-visible:outline-theme-500 dark:border-gray-700 dark:bg-gray-800';
const secondaryButtonClass = 'rounded-md border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800';
const updateDateFormatter = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

function updateTime(recordedAt: string) {
  return Date.parse(recordedAt.length === 10 ? `${recordedAt}T00:00:00+08:00` : recordedAt);
}

async function requestUpdates(path = '', init?: RequestInit): Promise<PrototypeUpdate[]> {
  const response = await fetch(`${API_PATH}${path}`, init);
  const result = await response.json().catch(() => null);
  if (!response.ok || !Array.isArray(result?.updates)) {
    throw new Error(result?.error || '更新记录维护服务暂不可用。');
  }
  return result.updates;
}

interface UpdateDraft {
  previous: PrototypeUpdate;
  date: string;
  time: string;
  modules: ModuleDraft[];
}

interface ModuleDraft {
  key: string;
  module: string;
  changes: string;
}

export default function PrototypeUpdateList({ canEdit, onEditingChange }: {
  canEdit: boolean;
  onEditingChange: (editing: boolean) => void;
}) {
  const [updates, setUpdates] = useState(prototypeUpdateHistory);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState<UpdateDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const keyword = search.trim().toLowerCase();
  const visibleUpdates = updates
    .map((update) => ({
      update,
      modules: keyword ? update.modules.filter(({ module, changes }) =>
        module.toLowerCase().includes(keyword)
        || changes.some((change) => change.toLowerCase().includes(keyword)),
      ) : update.modules,
    }))
    .filter(({ modules }) => modules.length > 0)
    .sort((first, second) => updateTime(second.update.recordedAt) - updateTime(first.update.recordedAt));

  useEffect(() => {
    if (!canEdit) return;
    const controller = new AbortController();
    requestUpdates('', { signal: controller.signal }).then(setUpdates).catch((failure) => {
      if (!controller.signal.aborted) setError(failure.message);
    });
    return () => controller.abort();
  }, [canEdit]);

  const beginEdit = (update: PrototypeUpdate) => {
    setError('');
    setMessage('');
    setDraft({
      previous: update,
      date: update.recordedAt.slice(0, 10),
      time: update.recordedAt.slice(11, 19),
      modules: update.modules.map(({ module, changes }, index) => ({
        key: String(index),
        module,
        changes: changes.join('\n'),
      })),
    });
    onEditingChange(true);
  };

  const finishEdit = () => {
    setDraft(null);
    setError('');
    onEditingChange(false);
  };

  const editModule = (key: string, patch: Partial<Pick<ModuleDraft, 'module' | 'changes'>>) => {
    setDraft((current) => current && {
      ...current,
      modules: current.modules.map((entry) => entry.key === key ? { ...entry, ...patch } : entry),
    });
  };

  const save = async () => {
    if (!draft || saving) return;
    const time = draft.time.length === 5 ? `${draft.time}:00` : draft.time;
    const update = {
      recordedAt: time ? `${draft.date}T${time}+08:00` : draft.date,
      modules: draft.modules.map(({ module, changes }) => ({
        module: module.trim(),
        changes: changes.split('\n').map((change) => change.trim()).filter(Boolean),
      })),
    };
    if (!draft.date || update.modules.some(({ module, changes }) => !module || !changes.length)) {
      setError('请填写日期，并为每个模块填写名称和至少一项调整简述。');
      return;
    }
    if (new Set(update.modules.map(({ module }) => module.toLowerCase())).size !== update.modules.length) {
      setError('同一轮更新中的功能模块名称不能重复。');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const next = await requestUpdates(`/${encodeURIComponent(draft.previous.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ previous: draft.previous, update }),
      });
      setUpdates(next);
      finishEdit();
      setMessage('更新记录已保存');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : '保存失败，请重试。');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div role="search" className="shrink-0 border-b border-gray-100 px-5 py-3 dark:border-gray-800">
        <input
          type="search"
          aria-label="搜索更新记录"
          placeholder="搜索功能模块或调整简述"
          value={search}
          disabled={Boolean(draft)}
          onChange={(event) => setSearch(event.target.value)}
          className={fieldClass}
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 text-gray-700 dark:text-gray-200">
        {error && <p role="alert" className="pt-3 text-xs text-red-600 dark:text-red-400">{error}</p>}
        {message && <p role="status" className="pt-3 text-xs text-emerald-700 dark:text-emerald-400">{message}</p>}
        {draft ? (
          <form onSubmit={(event) => { event.preventDefault(); void save(); }} className="space-y-3 py-4">
            <fieldset disabled={saving} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1 text-xs">
                  <span>日期</span>
                  <input type="date" required value={draft.date} className={fieldClass}
                    onChange={(event) => setDraft({ ...draft, date: event.target.value })} />
                </label>
                <label className="block space-y-1 text-xs">
                  <span>北京时间</span>
                  <input type="time" step="1" value={draft.time} className={fieldClass}
                    onChange={(event) => setDraft({ ...draft, time: event.target.value })} />
                </label>
              </div>
              {draft.modules.map(({ key, module, changes }, index) => (
                <fieldset key={key} className="space-y-2 border-t border-gray-100 pt-2 dark:border-gray-800">
                  <legend className="pr-2 text-xs font-medium">模块 {index + 1}</legend>
                  <div className="flex items-end gap-2">
                    <label className="block min-w-0 flex-1 space-y-1 text-xs">
                      <span>功能模块名称</span>
                      <input required value={module} className={fieldClass}
                        onChange={(event) => editModule(key, { module: event.target.value })} />
                    </label>
                    <button type="button" disabled={draft.modules.length === 1}
                      aria-label={`移除模块 ${index + 1}`}
                      onClick={() => setDraft({ ...draft, modules: draft.modules.filter((entry) => entry.key !== key) })}
                      className={secondaryButtonClass}>
                      移除
                    </button>
                  </div>
                  <label className="block space-y-1 text-xs">
                    <span>调整简述</span>
                    <textarea required rows={3} placeholder="每行填写一项改动" value={changes} className={fieldClass}
                      onChange={(event) => editModule(key, { changes: event.target.value })} />
                  </label>
                </fieldset>
              ))}
              <button type="button" className={secondaryButtonClass} onClick={() => setDraft({
                ...draft,
                modules: [...draft.modules, { key: crypto.randomUUID(), module: '', changes: '' }],
              })}>添加功能模块</button>
            </fieldset>
            <div className="flex justify-end gap-2">
              <button type="button" disabled={saving} onClick={finishEdit} className={secondaryButtonClass}>取消</button>
              <button type="submit" disabled={saving}
                className="rounded-md bg-theme-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-theme-700 disabled:opacity-50">
                {saving ? '保存中…' : '保存记录'}
              </button>
            </div>
          </form>
        ) : visibleUpdates.length === 0 ? (
          <p role="status" className="py-8 text-center text-sm text-gray-500 dark:text-gray-400">
            {keyword ? '未找到匹配的更新记录' : '暂无更新记录'}
          </p>
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {visibleUpdates.map(({ update, modules }) => (
              <li key={update.id} className="space-y-3 py-4">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <time dateTime={update.recordedAt} className="text-xs tabular-nums text-gray-500 dark:text-gray-400">
                    {update.recordedAt.length === 10 ? update.recordedAt : updateDateFormatter.format(new Date(update.recordedAt))}
                  </time>
                  {canEdit && <button type="button" onClick={() => beginEdit(update)} className={`ml-auto ${secondaryButtonClass}`}>编辑</button>}
                </div>
                {modules.map(({ module, changes }) => (
                  <div key={module} className="space-y-1">
                    <h3 className="text-sm font-semibold text-gray-950 dark:text-white">{module}</h3>
                    <ol className="list-decimal space-y-1 pl-5 text-sm leading-6">
                      {changes.map((change, index) => <li key={index} className="whitespace-pre-wrap break-words">{change}</li>)}
                    </ol>
                  </div>
                ))}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
