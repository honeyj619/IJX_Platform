import type { OnlineMeetingType } from '../store/meetingStore';

export interface MeetingInviteInfo {
  title: string;
  /** 已格式化的时间文案，如「12月15日(周二) 16:00-18:00」 */
  timeText: string;
  organizer?: string;
  meetingNo?: string;
  password?: string;
  location?: string;
  onlineType?: OnlineMeetingType;
  externalUrl?: string;
}

/**
 * 复制邀请 / 复制会议信息统一文案：主题、时间、组织者、会议号、入会密码、会议室/地点。
 * 客户端会议详情与 PC Web 门户详情共用，避免两套复制口径。
 */
export function buildMeetingInviteText(info: MeetingInviteInfo): string {
  const lines = [info.title, `时间：${info.timeText}`];
  if (info.organizer) lines.push(`组织者：${info.organizer}`);
  if (info.onlineType === 'ruyi') {
    lines.push(`会议号：${info.meetingNo || '未生成'}`);
    lines.push(`入会密码：${info.password || '未设置'}`);
  } else if (info.onlineType === 'external') {
    lines.push(`会议链接：${info.externalUrl || '未设置'}`);
  }
  if (info.location) lines.push(`会议室/地点：${info.location}`);
  return lines.join('\n');
}
