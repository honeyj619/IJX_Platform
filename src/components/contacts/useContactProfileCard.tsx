import { useCallback, useEffect, useRef, useState } from 'react';
import type { ContactPerson } from '@/data/contactDirectory';
import ContactProfileCard from './ContactProfileCard';

export interface ContactProfileCardOptions {
  /** 关闭名片并定位到联系人所属部门（通讯录组织下钻场景，可选） */
  onEnterDepartment?: (person: ContactPerson) => void;
  /** 名片打开后的额外回调（可选） */
  onOpen?: (person: ContactPerson) => void;
}

/**
 * 联系人名片固定工具（2026-12-01 通讯录名片封装）：
 * 任何功能引入本 hook 并渲染 `element`，即可通过 `openCard(person)` 拉起联系人名片。
 * 内部自带：名片弹框、操作 toast、打开/关闭状态与当前高亮人员 id。
 *
 * 用法：
 *   const { openCard, element, activePersonId } = useContactProfileCard();
 *   <button onClick={() => openCard(person)}>…</button>
 *   {element}
 */
export function useContactProfileCard(options: ContactProfileCardOptions = {}) {
  const [person, setPerson] = useState<ContactPerson | null>(null);
  const [toast, setToast] = useState('');
  /** 始终指向最新 options，避免回调闭包过期 */
  const optionsRef = useRef(options);
  optionsRef.current = options;

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 2200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const openCard = useCallback((target: ContactPerson) => {
    setPerson(target);
    optionsRef.current.onOpen?.(target);
  }, []);

  const closeCard = useCallback(() => setPerson(null), []);

  const showToast = useCallback((text: string) => setToast(text), []);

  const element = (
    <>
      <ContactProfileCard
        open={!!person}
        person={person}
        onClose={closeCard}
        onToast={showToast}
        onEnterDepartment={options.onEnterDepartment}
      />
      {toast ? (
        <div className="fixed bottom-6 left-1/2 z-[130] -translate-x-1/2 rounded-lg bg-gray-900/90 px-4 py-2 text-sm text-white shadow-lg dark:bg-gray-100/95 dark:text-gray-900">{toast}</div>
      ) : null}
    </>
  );

  return { openCard, closeCard, activePersonId: person?.id ?? null, element };
}
