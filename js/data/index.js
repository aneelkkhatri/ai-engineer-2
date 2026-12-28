import { PHASES } from './phases.js';
import { SHORTS_1_2 } from './shorts-1-2.js';
import { SHORTS_3_4 } from './shorts-3-4.js';
import { SHORTS_5_7 } from './shorts-5-7.js';

export { PHASES };
export const SHORTS = [...SHORTS_1_2, ...SHORTS_3_4, ...SHORTS_5_7];

export const PHASE_MAP = new Map(PHASES.map((p) => [p.id, p]));
export const SHORT_MAP = new Map(SHORTS.map((s) => [s.id, s]));

export function getPhase(phaseId) {
  return PHASE_MAP.get(phaseId);
}

export function getShortsByPhase(phaseId) {
  return SHORTS.filter((s) => s.phaseId === phaseId);
}
