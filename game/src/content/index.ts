/**
 * Content registry: the one place the engine reads game data from.
 * To add a zone's missions, import its list here and append it to MISSIONS.
 */
import { BOATS } from './boats';
import { ZONES } from './zones';
import { ISLANDS } from './islands';
import { RESIDENTS } from './residents';
import { LEVELS } from './levels';
import { LAGOON_MISSIONS } from './missions/lagoon';
import { GREEN_ISLANDS_MISSIONS } from './missions/greenIslands';
import { OPEN_SEA_MISSIONS } from './missions/openSea';
import { ICE_NORTH_MISSIONS } from './missions/iceNorth';
import type { BoatId, IslandDef, MissionDef, ResidentDef, ZoneDef, BoatDef } from './types';

export const MISSIONS: MissionDef[] = [...LAGOON_MISSIONS, ...GREEN_ISLANDS_MISSIONS, ...OPEN_SEA_MISSIONS, ...ICE_NORTH_MISSIONS];
export { BOATS, ZONES, ISLANDS, RESIDENTS, LEVELS };

const byId = <T extends { id: string }>(list: T[]) => new Map(list.map((x) => [x.id, x]));
const boatMap = byId(BOATS), zoneMap = byId(ZONES), islandMap = byId(ISLANDS), residentMap = byId(RESIDENTS), missionMap = byId(MISSIONS);

export const boat = (id: BoatId): BoatDef => boatMap.get(id)!;
export const zone = (id: string): ZoneDef => zoneMap.get(id)!;
export const island = (id: string): IslandDef => islandMap.get(id)!;
export const resident = (id: string): ResidentDef => residentMap.get(id)!;
export const mission = (id: string): MissionDef => missionMap.get(id)!;
export const portIslands = (): IslandDef[] => ISLANDS.filter((i) => i.port);

/** Captain level for a number of stars (GDD §8). */
export const levelFor = (stars: number): number => LEVELS.filter((l) => stars >= l.stars).reduce((m, l) => Math.max(m, l.level), 1);

export const canSailInZone = (destination: ZoneDef, boatId: BoatId, level: number): boolean =>
  level >= destination.minLevel && boat(boatId).level >= boat(destination.minBoat).level;

/** Task cards on the board of a port: right zone and level, not done yet (unless repeatable). */
export const missionsAt = (islandId: string, level: number, completed: Record<string, number>): MissionDef[] =>
  MISSIONS.filter((m) => m.board === islandId && m.minLevel <= level && (m.repeatable || !completed[m.id]));

/** Portrait picture of a resident or crew member: public/portraits/<model name>.png. */
export const portraitOf = (id: string): string | null => {
  if (id === 'daulet' || id === 'alem') return `portraits/${id}.png`;
  const character = residentMap.get(id);
  if (character?.portrait) return character.portrait;
  const m = character?.model;
  return m ? `portraits/${m.split('/').pop()!.replace('.glb', '.png')}` : null;
};
