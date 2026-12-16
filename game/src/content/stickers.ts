/**
 * Sticker album (stage 7): a soft collection goal without pressure (GDD §6.7).
 * Sticker ids: `resident:<id>` (met on a task), `island:<id>` (first docking), `sea:<creature>` (bottle).
 */
import { ISLANDS, MISSIONS, RESIDENTS } from './index';
import type { MissionDef } from './types';

/** Sea creatures found in bottles, in the order they are found. */
export const SEA_CREATURES = ['starfish', 'crab', 'octopus', 'dolphin', 'whale'] as const;
export type SeaCreature = typeof SEA_CREATURES[number];

/** Residents a mission lets the child meet: the giver, whoever says thanks, and passengers. */
export function missionResidents(def: MissionDef): string[] {
  const ids = new Set<string>([def.giver]);
  if (def.done.speaker) ids.add(def.done.speaker);
  for (const s of def.steps) if ('resident' in s) ids.add(s.resident);
  const known = new Set(RESIDENTS.map((r) => r.id));
  return [...ids].filter((id) => known.has(id));
}

/** Only residents somebody can actually meet get a place in the album. */
const metInMissions = new Set(MISSIONS.flatMap(missionResidents));

export const RESIDENT_STICKERS = RESIDENTS.filter((r) => metInMissions.has(r.id)).map((r) => `resident:${r.id}`);
export const ISLAND_STICKERS = ISLANDS.filter((i) => i.port).map((i) => `island:${i.id}`);
export const SEA_STICKERS = SEA_CREATURES.map((c) => `sea:${c}`);
export const ALL_STICKERS = [...RESIDENT_STICKERS, ...ISLAND_STICKERS, ...SEA_STICKERS];
const ALL = new Set(ALL_STICKERS);

export const isSticker = (id: string): boolean => ALL.has(id);

/** Shells a bottle gives when every sea sticker is already in the album. */
export const BOTTLE_SHELLS = 3;

/** Stickers an old save already earned (used by the save migration). */
export function earnedStickers(completed: Record<string, number>): string[] {
  const ids = new Set<string>(['island:home']);
  for (const m of MISSIONS) {
    if (!completed[m.id]) continue;
    for (const r of missionResidents(m)) ids.add(`resident:${r}`);
    ids.add(`island:${m.board}`);
    for (const s of m.steps) if ('at' in s) ids.add(`island:${s.at}`);
  }
  return ALL_STICKERS.filter((id) => ids.has(id));
}
