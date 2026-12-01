import {
  Bell, Building2, Headset, UserRoundPlus, Users, type LucideIcon,
} from 'lucide-react';

/** 通讯录分区：其中组织内 / 特别提醒为真实数据源 */
export type ContactScope = 'org' | 'external' | 'reminder' | 'groups' | 'service';

export const CONTACT_SCOPES: Array<{ key: ContactScope; label: string; icon: LucideIcon }> = [
  { key: 'org', label: '组织内联系人', icon: Building2 },
  { key: 'external', label: '外部联系人', icon: UserRoundPlus },
  { key: 'reminder', label: '特别提醒', icon: Bell },
  { key: 'groups', label: '我的群组', icon: Users },
  { key: 'service', label: '服务台', icon: Headset },
];
