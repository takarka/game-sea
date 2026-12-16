import { describe, it, expect } from 'vitest';
import { ISLANDS, ZONES } from '../content';
import { makeTerrain } from './terrain';
import { layoutPort, withPads } from './ports';
import { mulberry } from './noise';
import { SeaPickups, pickSpot } from './pickups';

const raw = makeTerrain(ISLANDS);
const layouts = ISLANDS.filter((i) => i.port).map((i) => layoutPort(i, raw, 2.2));
const ground = withPads(raw, layouts.flatMap((l) => l.pads));

describe('sea pickups', () => {
  it('float only on open water, away from islands and ports', () => {
    const rnd = mulberry(3);
    for (const zone of ZONES) {
      for (let k = 0; k < 60; k++) {
        const s = pickSpot(zone, rnd, ground, layouts)!;
        expect(s, zone.id).toBeTruthy();
        expect(ground(s.x, s.z)).toBeLessThan(-1.4);
        expect(Math.hypot(s.x - zone.center[0], s.z - zone.center[1])).toBeLessThan(zone.radius);
        for (const l of layouts) expect(Math.hypot(l.pierEnd.x - s.x, l.pierEnd.z - s.z), l.island).toBeGreaterThanOrEqual(18);
        for (const i of ISLANDS) expect(Math.hypot(i.x - s.x, i.z - s.z), i.id).toBeGreaterThan(i.radius);
      }
    }
  });

  it('are picked up by sailing through and come back later', () => {
    const p = new SeaPickups(ground, layouts);
    const got: string[] = [];
    p.onPickup = (k) => got.push(k);
    p.setZones([ZONES[0]]);
    p.update(0.016, 0, { x: 9999, z: 9999 }, 3, true);
    const shells = p.list().filter((i) => i.kind === 'shell');
    expect(shells).toHaveLength(6);
    expect(p.list().some((i) => i.kind === 'bottle')).toBe(false); // the bottle comes a bit later
    p.update(0.016, 1, shells[0], 3, false); // moored: nothing is picked
    expect(got).toEqual([]);
    p.update(0.016, 1.1, shells[0], 3, true);
    expect(got).toEqual(['shell']);
    p.update(0.7, 2, { x: 9999, z: 9999 }, 3, true);
    expect(p.list().filter((i) => i.kind === 'shell')).toHaveLength(5);
    p.update(0.016, 100, { x: 9999, z: 9999 }, 3, true);
    expect(p.list().filter((i) => i.kind === 'shell')).toHaveLength(6);
    expect(p.list().some((i) => i.kind === 'bottle')).toBe(true);
  });
});
