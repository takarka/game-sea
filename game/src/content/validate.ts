import type { IslandDef, MissionDef, ParcelSpec, Phrase, Text } from './types';
import { LANGS } from './types';
import { BOATS, ZONES, ISLANDS, RESIDENTS, MISSIONS, LEVELS } from './index';
import { WORKSHOP_PHRASES } from './workshop';
import { FISHING_LINES } from './fishing';
import { FUEL_EMPTY_LINE } from './fuel';
import { unloadParcels } from './parcels';

/** Checks all content for broken references and missing translations. Returns a list of problems. */
export function validateContent(): string[] {
  const errors: string[] = [];
  const err = (m: string) => errors.push(m);
  const text = (where: string, t: Text | undefined) => {
    if (!t) return err(`${where}: no text`);
    for (const l of LANGS) if (!t[l] || !t[l].trim()) err(`${where}: missing ${l} text`);
  };
  const unique = (kind: string, ids: string[]) => {
    const seen = new Set<string>();
    for (const id of ids) { if (seen.has(id)) err(`${kind}: duplicate id "${id}"`); seen.add(id); }
  };
  unique('boat', BOATS.map((b) => b.id));
  unique('zone', ZONES.map((z) => z.id));
  unique('island', ISLANDS.map((i) => i.id));
  unique('resident', RESIDENTS.map((r) => r.id));
  unique('mission', MISSIONS.map((m) => m.id));

  const islandIds = new Set(ISLANDS.map((i) => i.id));
  const portIds = new Set(ISLANDS.filter((i) => i.port).map((i) => i.id));
  const zoneIds = new Set(ZONES.map((z) => z.id));
  const residentIds = new Set(RESIDENTS.map((r) => r.id));
  const boatIds = new Set(BOATS.map((b) => b.id));

  const phrases: Phrase[] = [];
  BOATS.forEach((b) => text(`boat ${b.id}`, b.name));
  ZONES.forEach((z) => {
    text(`zone ${z.id}`, z.name);
    if (!boatIds.has(z.minBoat)) err(`zone ${z.id}: unknown boat ${z.minBoat}`);
  });
  ISLANDS.forEach((i: IslandDef) => {
    text(`island ${i.id}`, i.name);
    if (!zoneIds.has(i.zone)) return err(`island ${i.id}: unknown zone ${i.zone}`);
    const z = ZONES.find((zz) => zz.id === i.zone)!;
    if (Math.hypot(i.x - z.center[0], i.z - z.center[1]) + i.radius > z.radius) err(`island ${i.id}: outside zone ${z.id}`);
    if (i.port) text(`island ${i.id} port`, i.port.name);
    for (const j of ISLANDS) {
      if (j === i || j.zone !== i.zone) continue;
      if (Math.hypot(i.x - j.x, i.z - j.z) < i.radius + j.radius + 8) err(`island ${i.id}: too close to ${j.id}`);
    }
  });
  RESIDENTS.forEach((r) => {
    text(`resident ${r.id}`, r.name);
    if (!islandIds.has(r.home)) err(`resident ${r.id}: unknown home ${r.home}`);
    phrases.push(r.greeting);
  });
  MISSIONS.forEach((m: MissionDef) => {
    const w = `mission ${m.id}`;
    text(w, m.title);
    if (!residentIds.has(m.giver)) err(`${w}: unknown giver ${m.giver}`);
    if (!portIds.has(m.board)) err(`${w}: board ${m.board} is not a port`);
    if (!zoneIds.has(m.zone)) err(`${w}: unknown zone ${m.zone}`);
    if (!m.steps.length) err(`${w}: no steps`);
    phrases.push(m.intro, m.done);
    let aboard = new Set<string>();
    let parcels: ParcelSpec[] = [];
    m.steps.forEach((s, k) => {
      const ws = `${w} step ${k + 1} (${s.type})`;
      if ('at' in s && !portIds.has(s.at)) err(`${ws}: ${s.at} is not a port`);
      if ('resident' in s && !residentIds.has(s.resident)) err(`${ws}: unknown resident ${s.resident}`);
      if (s.type === 'board_passenger') aboard.add(s.resident);
      if (s.type === 'drop_passenger') {
        if (!aboard.has(s.resident)) err(`${ws}: ${s.resident} is not on board`);
        aboard.delete(s.resident);
      }
      if (s.type === 'load_parcels') {
        if (!s.parcels.length || s.parcels.some(({ count }) => !Number.isInteger(count) || count < 1)) err(`${ws}: invalid parcel amount`);
        parcels.push(...s.parcels);
        if (s.hint) text(`${ws} hint`, s.hint);
      }
      if (s.type === 'unload_parcels') {
        if (s.parcels && (!s.parcels.length || s.parcels.some(({ count }) => !Number.isInteger(count) || count < 1))) err(`${ws}: invalid delivery amount`);
        const remaining = unloadParcels(parcels, s.parcels);
        if (!parcels.length || !remaining) err(`${ws}: required parcels are missing`);
        if (remaining) parcels = remaining;
        if (s.hint) text(`${ws} hint`, s.hint);
      }
      if (s.type === 'collect' && s.count < 1) err(`${ws}: count < 1`);
    });
    if (aboard.size) err(`${w}: passengers never dropped: ${[...aboard].join(', ')}`);
    if (parcels.length) err(`${w}: parcels never unloaded`);
    if (m.reward.shells < 0 || m.reward.shells > 20) err(`${w}: reward should be 0–20 shells (kids count to 20)`);
  });
  phrases.push(...Object.values(WORKSHOP_PHRASES), ...Object.values(FISHING_LINES), FUEL_EMPTY_LINE);
  BOATS.forEach((b, k) => {
    if (k && b.price <= BOATS[k - 1].price) err(`boat ${b.id}: price must grow`);
    if (k && b.level < BOATS[k - 1].level) err(`boat ${b.id}: level must not drop`);
    if (b.level > LEVELS[LEVELS.length - 1].level) err(`boat ${b.id}: level ${b.level} does not exist`);
  });
  unique('phrase', phrases.map((p) => p.id));
  phrases.forEach((p) => text(`phrase ${p.id}`, p));
  LEVELS.forEach((l, k) => { if (k && l.stars <= LEVELS[k - 1].stars) err(`level ${l.level}: stars must grow`); });
  return errors;
}

/** All spoken phrases (for the voice generator). */
export function allPhrases(): Phrase[] {
  return [...RESIDENTS.map((r) => r.greeting), ...MISSIONS.flatMap((m) => [m.intro, m.done]), ...Object.values(WORKSHOP_PHRASES), ...Object.values(FISHING_LINES), FUEL_EMPTY_LINE];
}
