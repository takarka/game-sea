import type { KidColor, MissionDef, MissionStep, ParcelSpec } from '../content/types';
import { unloadParcels } from '../content/parcels';

/** What a passenger may ask for on the way (GDD §6.1): sail gently, or fast. Never a penalty. */
export type PassengerWish = 'slow' | 'fast';

/** Progress of one active mission (saved in the game save). */
export interface MissionRun {
  id: string;
  step: number;
  collected: number;
  aboard: string[];
  cargo: ParcelSpec[];
  finished: boolean;
  /** Stage 7: the passenger's wish for this trip (absent in older saves). */
  wish?: PassengerWish;
  /** The wish came true: one bonus star when the mission ends. */
  wishMet?: boolean;
}

/** Things that happen in the world and may move a mission forward. */
export type GameEvent =
  | { type: 'docked'; island: string }
  | { type: 'collected'; item: string }
  /** The child put the parcels into the boat by hand on the pier. */
  | { type: 'loaded'; island: string; parcels: ParcelSpec[] };

export function startMission(def: MissionDef): MissionRun {
  return { id: def.id, step: 0, collected: 0, aboard: [], cargo: [], finished: false };
}

/** Count of each colour in a parcel list. */
function tally(list: ParcelSpec[]): Map<KidColor, number> {
  const m = new Map<KidColor, number>();
  for (const { color, count } of list) m.set(color, (m.get(color) ?? 0) + count);
  return m;
}

/** Same colours in the same amounts (order does not matter). */
export function sameParcels(a: ParcelSpec[], b: ParcelSpec[]): boolean {
  const ta = tally(a), tb = tally(b);
  if (ta.size !== tb.size) return false;
  for (const [c, n] of ta) if (tb.get(c) !== n) return false;
  return true;
}

/** Does this event complete the step? Returns the updated run if so. */
function tryStep(step: MissionStep, run: MissionRun, ev: GameEvent): MissionRun | null {
  switch (step.type) {
    case 'board_passenger':
      return ev.type === 'docked' && ev.island === step.at ? { ...run, aboard: [...run.aboard, step.resident] } : null;
    case 'drop_passenger':
      return ev.type === 'docked' && ev.island === step.at ? { ...run, aboard: run.aboard.filter((r) => r !== step.resident) } : null;
    case 'load_parcels':
      // Stage 7: parcels are loaded by hand on the pier, docking alone does not load them.
      return ev.type === 'loaded' && ev.island === step.at && sameParcels(ev.parcels, step.parcels)
        ? { ...run, cargo: [...run.cargo, ...step.parcels] } : null;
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
 * After a hand loading the boat is still at that port, so later steps there complete too.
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
    if (ev.type === 'loaded') ev = { type: 'docked', island: ev.island };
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

/** Parcels waiting on this pier to be loaded by hand, or null when the current step is something else. */
export function pendingLoad(def: MissionDef, run: MissionRun, dockedAt: string | null): ParcelSpec[] | null {
  if (run.finished || !dockedAt) return null;
  const s = def.steps[run.step];
  return s?.type === 'load_parcels' && s.at === dockedAt ? s.parcels : null;
}

/* ------------------------------------------------------------ passenger wishes */

/** Seconds of sailing the way the passenger likes for the bonus star (added up, never reset). */
export const WISH_SECONDS = 8;

/**
 * Some trips the passenger asks for something. Deterministic: it depends on the mission and how
 * many times it was done, so the same trip is not always the same and tests stay stable.
 */
export function wishFor(missionId: string, timesDone: number): PassengerWish | undefined {
  let h = 0;
  for (const ch of missionId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return ([undefined, 'slow', 'fast'] as const)[(h + timesDone) % 3];
}

/** Is the boat sailing the way the passenger wished? `ratio` is speed / max speed (0..1). */
export function wishHolds(wish: PassengerWish, ratio: number): boolean {
  return wish === 'slow' ? ratio > 0.04 && ratio < 0.6 : ratio > 0.75;
}
