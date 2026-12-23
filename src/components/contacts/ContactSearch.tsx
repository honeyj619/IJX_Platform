import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { CONTACT_ORG_ROOT, type ContactPerson } from '@/data/contactDirectory';
import ContactAvatar from './ContactAvatar';

interface ContactSearchProps {
  /** 搜索池：通讯录全量联系人 */
  people: ContactPerson[];
  /** 点击结果：由外部跳转定位并打开名片 */
  onSelect: (person: ContactPerson) => void;
}

/** 姓名命中片段高亮 */
function HighlightName({ name, query }: { name: string; query: string }) {
  const index = name.toLowerCase().indexOf(query.toLowerCase());
  if (index < 0 || !query) {
    return <span className="truncate text-[var(--ui-text-title)]">{name}</span>;
  }
  return (
    <span className="truncate text-[var(--ui-text-title)]">
      {name.slice(0, index)}
      <span className="text-theme-600 dark:text-theme-400">{name.slice(index, index + query.length)}</span>
      {name.slice(index + query.length)}
    </span>
  );
}

/** 通讯录顶栏搜索：输入即下拉展示匹配联系人，点击结果由外部定位并打开名片 */
export default function ContactSearch({ people, onSelect }: ContactSearchProps) {
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const trimmed = query.trim();
  const results = useMemo(() => {
    if (!trimmed) return [];
    const keyword = trimmed.toLowerCase();
    return people.filter((person) =>
      [person.name, person.title, person.department, person.organizationUnit]
        .some((field) => field?.toLowerCase().includes(keyword)),
    );
  }, [people, trimmed]);

  /** 下拉关闭：点击面板外或按 Esc（不用 onBlur，避免点击结果前先关闭） */
  useEffect(() => {
    if (!focused) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setFocused(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFocused(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [focused]);

  const dropdownOpen = focused && trimmed.length > 0;

  const select = (person: ContactPerson) => {
    onSelect(person);
    setQuery('');
    setFocused(false);
  };

  return (
    <div ref={rootRef} className="relative w-56 shrink-0">
      <div className="flex h-9 items-center gap-2 rounded-full border border-gray-200 bg-white px-3 transition focus-within:border-theme-400 focus-within:ring-2 focus-within:ring-theme-500/15 dark:border-gray-700 dark:bg-gray-800">
        <Search size={15} className="shrink-0 text-[var(--ui-text-weak)]" aria-hidden="true" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onFocus={() => setFocused(true)}
          placeholder="搜索"
          aria-label="搜索联系人"
          className="min-w-0 flex-1 bg-transparent text-sm text-[var(--ui-text-title)] outline-none placeholder:text-[var(--ui-text-weak)]"
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="清空搜索"
            className="shrink-0 rounded-full p-0.5 text-[var(--ui-text-weak)] hover:bg-gray-100 hover:text-[var(--ui-text-title)] dark:hover:bg-gray-700"
          >
            <X size={14} />
          </button>
        ) : null}
      </div>

      {dropdownOpen ? (
        <div className="absolute right-0 top-full z-40 mt-2 w-80 overflow-hidden rounded-xl border border-gray-100 bg-white shadow-lg dark:border-gray-700 dark:bg-gray-900">
          <p className="px-4 pb-1 pt-3 text-xs text-[var(--ui-text-weak)]">联系人</p>
          <div className="max-h-80 overflow-y-auto pb-1">
            {results.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-[var(--ui-text-weak)]">未找到相关联系人</p>
            ) : (
              results.map((person) => (
                <button
                  key={person.id}
                  type="button"
                  onClick={() => select(person)}
                  className="flex w-full items-center gap-3 px-4 py-2 text-left transition hover:bg-gray-50 dark:hover:bg-gray-800"
                >
                  <ContactAvatar name={person.name} size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">
                      <HighlightName name={person.name} query={trimmed} />
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-[var(--ui-text-weak)]">
                      {[CONTACT_ORG_ROOT.name, person.department, person.organizationUnit].filter(Boolean).join('/')}
                    </span>
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
