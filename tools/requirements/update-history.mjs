import fs from 'node:fs/promises';
import path from 'node:path';
import { writeFilesAtomically } from './atomic-write.mjs';

function requestError(statusCode, message) {
  return Object.assign(new Error(message), { statusCode });
}

function normalizeModule(input) {
  const module = typeof input?.module === 'string' ? input.module.trim() : '';
  const changes = Array.isArray(input?.changes) ? input.changes.map(
    (change) => typeof change === 'string' ? change.trim() : '',
  ).filter(Boolean) : [];
  if (!module || !changes.length) throw requestError(400, '每个模块都需要填写名称和至少一项调整简述。');
  return { module, changes };
}

function normalizeUpdate(input) {
  const recordedAt = typeof input?.recordedAt === 'string' ? input.recordedAt.trim() : '';
  const time = recordedAt.match(/^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2}:\d{2})\+08:00)?$/);
  const day = time && new Date(time[1]);
  if (!time || !day || Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== time[1]
      || (time[2] && !/^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(time[2]))) {
    throw requestError(400, '请填写有效的北京时间。');
  }
  if (!Array.isArray(input?.modules) || !input.modules.length) {
    throw requestError(400, '每轮更新至少需要一个功能模块。');
  }
  const modules = input.modules.map(normalizeModule);
  if (new Set(modules.map(({ module }) => module.toLowerCase())).size !== modules.length) {
    throw requestError(400, '同一轮更新中的功能模块名称不能重复。');
  }
  return { recordedAt, modules };
}

export class UpdateHistoryStore {
  constructor(rootDir) {
    this.filePath = path.resolve(rootDir, 'src/data/prototypeUpdateHistory.json');
    this.pendingWrite = Promise.resolve();
  }

  async read() {
    await this.pendingWrite;
    return JSON.parse(await fs.readFile(this.filePath, 'utf8'));
  }

  update(id, input) {
    const write = this.pendingWrite.then(async () => {
      const updates = JSON.parse(await fs.readFile(this.filePath, 'utf8'));
      const index = updates.findIndex((update) => update.id === id);
      if (index < 0) throw requestError(404, '这条更新记录已不存在。');
      const current = normalizeUpdate(updates[index]);
      const next = normalizeUpdate(input?.update);
      if (JSON.stringify(current) !== JSON.stringify(normalizeUpdate(input?.previous))) {
        if (JSON.stringify(current) === JSON.stringify(next)) return updates;
        throw requestError(409, '记录已被其他编辑更新。请取消编辑，重新打开更新记录后核对最新内容。');
      }
      updates[index] = { id, ...next };
      await writeFilesAtomically([{
        filePath: this.filePath,
        content: `${JSON.stringify(updates, null, 2)}\n`,
      }]);
      return updates;
    });
    this.pendingWrite = write.catch(() => {});
    return write;
  }
}
