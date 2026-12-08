import updateHistory from './prototypeUpdateHistory.json';

export interface PrototypeUpdate {
  id: string;
  recordedAt: string;
  modules: readonly PrototypeUpdateModule[];
}

export interface PrototypeUpdateModule {
  module: string;
  changes: readonly string[];
}

export const prototypeUpdateHistory: readonly PrototypeUpdate[] = updateHistory;
