import type { MissionDef, MissionStep, ParcelSpec } from '../content/types';
import { unloadParcels } from '../content/parcels';

/** Progress of one active mission (saved in the game save). */
export interface MissionRun {
  id: string;
  step: number;
  collected: number;
  aboard: string[];
  cargo: ParcelSpec[];
  finished: boolean;
}

/** Things that happen in the world and may move a mission forward. */
export type GameEvent =
  | { type: 'docked'; island: string }
  | { type: 'collected'; item: string };

export function startMission(def: MissionDef): MissionRun {
  return { id: def.id, step: 0, collected: 0, aboard: [], cargo: [], finished: false };
}

/** Does this event complete the step? Returns the updated run if so. */
function tryStep(step: MissionStep, run: MissionRun, ev: GameEvent): MissionRun | null {
  switch (step.type) {
    case 'board_passenger':
      return ev.type === 'docked' && ev.island === step.at ? { ...run, aboard: [...run.aboard, step.resident] } : null;
    case 'drop_passenger':
      return ev.type === 'docked' && ev.island === step.at ? { ...run, aboard: run.aboard.filter((r) => r !== step.resident) } : null;
    case 'load_parcels':
      return ev.type === 'docked' && ev.island === step.at ? { ...run, cargo: [...run.cargo, ...step.parcels] } : null;
    case 'unload_parcels': {
      if (ev.type !== 'docked' || ev.island !== step.at) return null;
      const cargo = unloadParcels(run.cargo, step.parcels);
      return cargo ? { ...run, cargo } : null;
    }
    case 'visit':
      return ev.type === 'docked' && ev.island === step.at ? run : null;
    case 'collect': {
      if (ev.type !== 'collected' || ev.item !== step.item) return null;
      const collected = run.collected + 1;
      // Partial progress is kept; the step completes only at the target count.
      return collected >= step.count ? { ...run, collected: 0 } : { ...run, collected, step: run.step - 1 };
    }
  }
}

/**
 * Applies an event. Several steps at the same port (unload, then load) complete with one docking.
 * Returns the new run and how many steps advanced.
 */
export function applyEvent(def: MissionDef, run: MissionRun, ev: GameEvent): { run: MissionRun; advanced: number } {
  let cur = run, advanced = 0;
  while (!cur.finished && cur.step < def.steps.length) {
    const next = tryStep(def.steps[cur.step], cur, ev);
    if (!next) break;
    if (next.step < cur.step) return { run: { ...next, step: cur.step }, advanced }; // partial collect
    cur = { ...next, step: cur.step + 1 };
    advanced++;
    if (ev.type === 'collected') break; // one pickup = at most one step
  }
  if (cur.step >= def.steps.length) cur = { ...cur, finished: true };
  return { run: cur, advanced };
}

/** Like applyEvent, and also tells which steps were just completed (for messages and effects). */
export function progress(def: MissionDef, run: MissionRun, ev: GameEvent): { run: MissionRun; done: MissionStep[]; collectedNow: boolean } {
  const { run: next, advanced } = applyEvent(def, run, ev);
  const collectedNow = ev.type === 'collected' && (advanced > 0 || next.collected !== run.collected);
  return { run: next, done: def.steps.slice(run.step, run.step + advanced), collectedNow };
}

/** Where the boat should go next (for the glowing path hint). */
export function currentTarget(def: MissionDef, run: MissionRun): { island?: string; area?: { x: number; z: number; r: number } } | null {
  if (run.finished) return null;
  const s = def.steps[run.step];
  if (s.type === 'collect') return { area: s.area };
  return { island: s.at };
}
