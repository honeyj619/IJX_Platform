import { BookOpen, MonitorCog, Sparkles, Users } from "lucide-react";
import type { RuyiAgent } from "../../data/ruyiCapabilities";

/** V7.2：智能体图标（侧栏分段/徽标与新对话首页头像共用，保证所有智能体页面样式一致）
 *  安全小吉等提供形象图（avatarSrc）的智能体按高度填充、底色透明渲染（不裁圆、不加底色），其余按 iconKey 渲染图标 */
export default function RuyiAgentIcon({ agent, size = 14 }: { agent: RuyiAgent; size?: number }) {
  if (agent.avatarSrc) {
    return (
      <img
        src={agent.avatarSrc}
        alt={agent.name}
        className="max-w-none object-contain"
        style={{ height: size, width: "auto" }}
      />
    );
  }
  if (agent.iconKey === "book-open") return <BookOpen size={size} />;
  if (agent.iconKey === "users") return <Users size={size} />;
  if (agent.iconKey === "monitor-cog") return <MonitorCog size={size} />;
  return <Sparkles size={size} />;
}
