import type { ReactNode } from 'react';
import { MAIN_USER_AVATAR } from '../../data/people';
import fallbackAvatar from '../../prototype/assets/profile/avatar-liangjie.png';

interface Props {
  id?: string;
  avatar: string;
  name: string;
  isMe?: boolean;
  highlighted?: boolean;
  card?: boolean;
  time?: string;
  children: ReactNode;
  footer?: ReactNode;
}

export default function ChatMessageRow({ id, avatar, name, isMe, highlighted, card, time, children, footer }: Props) {
  return (
    <div
      id={id} data-chat-side={isMe ? "outgoing" : "incoming"}
      className={`flex gap-4 rounded-xl transition-all duration-300 ${isMe ? 'flex-row-reverse' : ''} ${highlighted ? 'bg-amber-50 px-3 py-2 ring-2 ring-amber-300' : ''}`}
    >
      <div className="flex-shrink-0">
        <img
          src={isMe ? MAIN_USER_AVATAR : avatar}
          alt={isMe ? "我" : name}
          className="w-12 h-12 rounded-full object-cover"
          onError={isMe ? event => {
            if (event.currentTarget.getAttribute('src') !== fallbackAvatar) event.currentTarget.src = fallbackAvatar;
          } : undefined}
        />
      </div>
      <div className={`relative group min-w-0 ${card ? "flex-1 max-w-[480px]" : "max-w-xl"} ${isMe ? 'items-end' : 'items-start'} flex flex-col`}>
        {card ? children : (
          <div className={`relative max-w-full rounded-2xl shadow-sm border overflow-hidden ${isMe ? 'bg-mint-50 text-gray-700 border-mint-200 dark:bg-mint-900/30 dark:text-mint-100 dark:border-mint-700/50' : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-100 dark:border-gray-700'}`}>
            {children}
          </div>
        )}
        {time && <span className="text-xs text-gray-400 mt-1 px-1">{time}</span>}
        {footer}
      </div>
    </div>
  );
}
