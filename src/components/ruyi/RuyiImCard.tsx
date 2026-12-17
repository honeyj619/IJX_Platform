import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { h, render } from 'vue';
import ChatMessageRow from '../messages/ChatMessageRow';
import MessageCard from '../messages/MessageCard.vue';
import assistantAvatar from '../../assets/ruyi-assistant-avatar.png';
import type { BusinessMessageCardData } from '../../types/businessMessageCard';

interface Props {
  title: string;
  /** V8.2：消息统一不展示时间——仅业务卡片自带时间戳时由 MessageCard 渲染 */
  time?: string;
  footer: ReactNode;
  card?: BusinessMessageCardData;
  content?: string;
  open?: () => void;
  actions?: { label: string; disabled?: boolean; run: () => void }[];
}

export default function RuyiImCard({ title, time, footer, card, content, open, actions }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  // 更新消息时复用同一个 Vue 节点，卸载会话时再释放。
  useLayoutEffect(() => {
    const node = host.current!;
    return () => render(null, node);
  }, []);

  useLayoutEffect(() => {
    const link = (href?: string) => href ? () => navigate(href) : undefined;
    const target = card?.href || card?.actions.find(action => action.variant === 'primary')?.href;
    const buttons = actions ?? card?.actions.filter(action => action.href && action.label.trim())
      .map(action => ({ label: action.label, run: () => navigate(action.href) })) ?? [];
    render(h(MessageCard, {
      'data-message-card-id': card?.id,
      title,
      status: card?.status?.label,
      content: card?.category === 'meeting' ? undefined : card?.subtitle || content,
      summary: card?.summary,
      fields: [
        ...(card?.metrics ?? []).filter(metric => metric.value.trim()).map(metric => ({
          label: metric.label, value: metric.value + (metric.unit ?? ''),
        })),
        ...(card?.fields ?? []),
      ],
      items: card?.items?.map(item => ({ ...item, status: item.status?.label, open: link(item.href) })),
      time: card?.timestamp || time,
      open: open ?? link(target),
      actions: buttons.length ? [buttons] : [],
    }), host.current!);
  }, [title, time, card, content, open, actions, navigate]);

  return (
    <ChatMessageRow card avatar={assistantAvatar} name="如意助手" footer={footer}>
      <div className="w-full" ref={host} />
    </ChatMessageRow>
  );
}
