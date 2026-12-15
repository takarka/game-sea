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
import type { BoatId, IslandDef, MissionDef, ResidentDef, ZoneDef, BoatDef } from './types';

export const MISSIONS: MissionDef[] = [...LAGOON_MISSIONS];
export { BOATS, ZONES, ISLANDS, RESIDENTS, LEVELS };

const byId = <T extends { id: string }>(list: T[]) => new Map(list.map((x) => [x.id, x]));
const boatMap = byId(BOATS), zoneMap = byId(ZONES), islandMap = byId(ISLANDS), residentMap = byId(RESIDENTS), missionMap = byId(MISSIONS);

export const boat = (id: BoatId): BoatDef => boatMap.get(id)!;
export const zone = (id: string): ZoneDef => zoneMap.get(id)!;
export const island = (id: string): IslandDef => islandMap.get(id)!;
export const resident = (id: string): ResidentDef => residentMap.get(id)!;
export const mission = (id: string): MissionDef => missionMap.get(id)!;
export const portIslands = (): IslandDef[] => ISLANDS.filter((i) => i.port);
