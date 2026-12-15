/**
 * PC Web 发起如意会议的客户端桥接（原型演示）。
 *
 * 真实环境下 Web 端无法确认原生客户端的安装与启动结果，最终由客户端壳/协议处理；
 * 原型通过 localStorage 记录拉起请求，并由“未安装客户端”演示入口覆盖下载分支。
 */

export const CLIENT_INSTALL_STORAGE_KEY = 'ijx-client-installed';
export const CLIENT_MEETING_START_HANDOFF_KEY = 'ijx-client-meeting-start-request';

export interface ClientMeetingStartPayload {
  meetingId: string;
  meetingNo?: string;
  password?: string;
  title?: string;
}

/** 客户端深链（原型只用于记录与验收说明，不直接跳转自定义协议） */
export function buildIjxMeetingStartUrl(payload: ClientMeetingStartPayload): string {
  const params = new URLSearchParams({ meetingId: payload.meetingId });
  if (payload.meetingNo) params.set('meetingNo', payload.meetingNo.replace(/\s/g, ''));
  if (payload.title) params.set('title', payload.title);
  return `ijx://meeting/start?${params.toString()}`;
}

/** 读取客户端安装状态：默认已安装；演示入口可写入未安装状态 */
export function isIjxClientInstalled(): boolean {
  try {
    return window.localStorage.getItem(CLIENT_INSTALL_STORAGE_KEY) !== '0';
  } catch {
    return true;
  }
}

export function setIjxClientInstalled(installed: boolean): void {
  try {
    window.localStorage.setItem(CLIENT_INSTALL_STORAGE_KEY, installed ? '1' : '0');
  } catch {
    // 本地存储不可用时按默认已安装处理
  }
}

/**
 * 记录发起会议请求并返回客户端深链。
 * 原型不执行自定义协议跳转，避免浏览器把当前门户页顶掉；真实客户端壳读取该交接记录或协议。
 */
export function requestClientMeetingStart(payload: ClientMeetingStartPayload): string {
  const url = buildIjxMeetingStartUrl(payload);
  try {
    window.localStorage.setItem(CLIENT_MEETING_START_HANDOFF_KEY, JSON.stringify({
      ...payload,
      url,
      requestedAt: Date.now(),
    }));
  } catch {
    // 交接记录失败不阻塞前端反馈
  }
  return url;
}
