import type { ProjectWeeklyData } from './projectWeeklyReport';
import { buildProjectWeeklyData } from './projectWeeklyReport';
import { workItems } from './workItems';
import type { PersonalReportSnapshot, ReportRecordType } from './reportSendRecords';

export type SavedReportRecord = {
  id: string;
  reportKey: string;
  reportType: ReportRecordType;
  title: string;
  sender: string;
  savedAt: string;
  period: string;
  projectId?: string;
  projectCode?: string;
  projectName?: string;
  projectOwner?: string;
  projectMembers: string[];
  reportTo: string[];
  copyTo: string[];
  sourceLabels: string[];
  contentHash: string;
  htmlContent: string;
  weeklyData?: ProjectWeeklyData;
  personalSnapshot?: PersonalReportSnapshot;
};

type ReportKeyInput = {
  sender: string;
  reportType: ReportRecordType;
  period: string;
  projectId?: string;
  projectName?: string;
};

const STORAGE_KEY = 'ijx-saved-reports-v1';
const ACTIVE_REPORT_KEY = 'ijx-advisor-active-saved-report-v1';
export const SAVED_REPORTS_EVENT = 'ijx-saved-reports-change';

const canUseStorage = () => typeof window !== 'undefined' && Boolean(window.localStorage);

/** 演示种子：首次使用且无任何已保存记录时注入一条，便于查看详情与保存/提交流程 */
const buildSeedSavedReports = (): SavedReportRecord[] => {
  // 选取一个"关注"状态项目构造黄灯周报（演示企微分区触发条件），另保留一条个人汇报
  const project = workItems.find(item => item.riskLevel === '关注') || workItems[0];
  const weeklyData = buildProjectWeeklyData({
    projectId: project.id,
    projectName: project.title,
    teamName: project.teamName,
    progress: project.progress,
    riskLevel: project.riskLevel,
    latestReport: project.latestReport,
    weekNumber: 41,
    period: '2026-10-12 ~ 2026-10-16',
  });
  const projectRecord: SavedReportRecord = {
    id: 'seed-saved-project-41',
    reportKey: JSON.stringify(['梁吉力', '项目汇报', project.title, '2026-10-12~2026-10-16']),
    reportType: '项目汇报',
    title: `${project.title}第41周项目周报`,
    sender: '梁吉力',
    savedAt: '2026-10-14 09:40',
    period: '2026-10-12 至 2026-10-16',
    projectId: project.id,
    projectCode: project.id.toUpperCase(),
    projectName: project.title,
    projectOwner: project.owner,
    projectMembers: [],
    reportTo: ['接总'],
    copyTo: ['任总'],
    sourceLabels: ['禅道项目数据'],
    contentHash: 'seedproj41',
    htmlContent: '',
    weeklyData: { ...weeklyData, healthLight: weeklyData.healthLight === 'green' ? 'yellow' : weeklyData.healthLight },
  };
  return [projectRecord];
};

export const ensureSeedSavedReport = () => {
  if (!canUseStorage()) return;
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return;
    } catch { /* 落入下方注入 */ }
  }
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(buildSeedSavedReports()));
};

export const createReportBusinessKey = ({ sender, reportType, period, projectId, projectName }: ReportKeyInput) => JSON.stringify([
  sender.trim(),
  reportType,
  (projectId || projectName || '').trim(),
  period.replace(/\s+/g, ''),
]);

export const hashReportContent = (value: unknown) => {
  const source = typeof value === 'string' ? value : JSON.stringify(value);
  let hash = 2166136261;
  for (let index = 0; index < source.length; index += 1) {
    hash ^= source.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
};

export const getSavedReportRecords = (): SavedReportRecord[] => {
  if (!canUseStorage()) return [];
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed as SavedReportRecord[] : [];
  } catch {
    return [];
  }
};

export const upsertSavedReportRecords = (records: SavedReportRecord[]) => {
  if (!canUseStorage() || records.length === 0) return;
  const incomingKeys = new Set(records.map(record => record.reportKey));
  const existing = getSavedReportRecords().filter(record => !incomingKeys.has(record.reportKey));
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...records, ...existing]));
  window.localStorage.setItem(ACTIVE_REPORT_KEY, records[0].reportKey);
  window.dispatchEvent(new CustomEvent(SAVED_REPORTS_EVENT));
};

export const getActiveSavedReport = () => {
  if (!canUseStorage()) return null;
  const reportKey = window.localStorage.getItem(ACTIVE_REPORT_KEY);
  return reportKey ? getSavedReportRecords().find(record => record.reportKey === reportKey) || null : null;
};

export const clearActiveSavedReport = () => {
  if (canUseStorage()) window.localStorage.removeItem(ACTIVE_REPORT_KEY);
};

export const subscribeSavedReports = (listener: () => void) => {
  if (typeof window === 'undefined') return () => undefined;
  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) listener();
  };
  window.addEventListener('storage', handleStorage);
  window.addEventListener(SAVED_REPORTS_EVENT, listener);
  return () => {
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener(SAVED_REPORTS_EVENT, listener);
  };
};

export const createSavedReportId = () => `saved-report-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
