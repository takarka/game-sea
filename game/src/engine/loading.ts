import type { KidColor, ParcelSpec } from '../content/types';
import { mulberry } from './noise';

/** Colours a distractor box may have (easy to tell apart for a 4-year-old). */
const DISTRACTORS: KidColor[] = ['red', 'blue', 'yellow', 'green', 'orange', 'purple'];

/** The parcels as one colour per box: [{blue,2}] → ['blue','blue']. */
export function expandParcels(parcels: ParcelSpec[]): KidColor[] {
  return parcels.flatMap(({ color, count }) => Array.from({ length: count }, () => color));
}

function hash(s: string): number {
  let h = 7;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

/**
 * Boxes standing on the pier: the needed ones plus boxes of other colours, 3 to 5 in all, shuffled.
 * The same `seed` always gives the same pier (stable when the panel re-renders).
 */
export function dockBoxes(parcels: ParcelSpec[], seed: string): KidColor[] {
  const need = expandParcels(parcels);
  const rnd = mulberry(hash(seed));
  const used = new Set(need);
  const pool = DISTRACTORS.filter((c) => !used.has(c));
  const total = Math.max(3, Math.min(5, need.length + 2));
  const boxes = [...need];
  while (boxes.length < total && pool.length) boxes.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  for (let i = boxes.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [boxes[i], boxes[j]] = [boxes[j], boxes[i]];
  }
  return boxes;
}

/** Colours still missing in the boat, in the order they were asked for. */
export function stillNeeded(parcels: ParcelSpec[], loaded: KidColor[]): KidColor[] {
  const left = [...loaded];
  return expandParcels(parcels).filter((c) => {
    const i = left.indexOf(c);
    if (i < 0) return true;
    left.splice(i, 1);
    return false;
  });
}

/** May this box go into the boat now? (Right colour and not loaded enough of it yet.) */
export function canLoad(parcels: ParcelSpec[], loaded: KidColor[], color: KidColor): boolean {
  return stillNeeded(parcels, loaded).includes(color);
}
