import type { RoomPickerItem } from '../components/RoomPickerDialog';

/**
 * 日程 / 会议创建入口共用的会议室候选（客户端独立窗口与 PC Web 门户创建日程弹框同源）。
 * 展示顺序与设备信息沿用日历既有清单，需审批房间保持 approval 标记。
 */
export const scheduleRoomPickerItems: RoomPickerItem[] = [
  { id: '6502', name: '6502 会议室', capacity: 20, equipment: ['桌子', '凳子', '电视'], imageTone: 'from-slate-200 via-stone-100 to-slate-300' },
  { id: '6407', name: '6407 会议室', capacity: 40, equipment: ['桌子', '凳子', '投影仪', '电视'], imageTone: 'from-stone-200 via-white to-emerald-100' },
  { id: '6404', name: '6404 会议室', capacity: 6, equipment: ['桌子', '凳子', '电视'], imageTone: 'from-slate-100 via-zinc-200 to-stone-300' },
  { id: '6401', name: '6401 会议室', capacity: 16, equipment: ['桌子', '凳子', '电视', '白板'], imageTone: 'from-stone-100 via-rose-50 to-slate-200' },
  { id: '2210', name: '2210 会议室', capacity: 50, equipment: ['桌子', '凳子', '投影仪', '话筒'], approval: true, imageTone: 'from-stone-200 via-stone-100 to-amber-100' },
  { id: '2203', name: '2203 会议室', capacity: 24, equipment: ['桌子', '凳子', '投影仪'], approval: true, imageTone: 'from-neutral-100 via-white to-slate-200' },
  { id: '2206', name: '2206 会议室', capacity: 30, equipment: ['桌子', '凳子', '投影仪'], approval: true, imageTone: 'from-stone-300 via-stone-100 to-slate-200' },
  { id: '2208', name: '2208 会议室', capacity: 18, equipment: ['桌子', '凳子', '投影仪'], approval: true, imageTone: 'from-slate-200 via-white to-blue-100' },
];
