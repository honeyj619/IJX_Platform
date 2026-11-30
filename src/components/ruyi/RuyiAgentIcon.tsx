import { BookOpen, MonitorCog, Sparkles, Users } from "lucide-react";
import type { RuyiAgentIconKey } from "../../data/ruyiCapabilities";

/** V7.2：智能体图标（侧栏分段/徽标与新对话首页头像共用，保证所有智能体页面样式一致） */
export default function RuyiAgentIcon({ iconKey, size = 14 }: { iconKey: RuyiAgentIconKey; size?: number }) {
  if (iconKey === "book-open") return <BookOpen size={size} />;
  if (iconKey === "users") return <Users size={size} />;
  if (iconKey === "monitor-cog") return <MonitorCog size={size} />;
  return <Sparkles size={size} />;
}
