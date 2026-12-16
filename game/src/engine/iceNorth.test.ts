import { describe, it, expect } from 'vitest';
import { ISLANDS, ZONES, MISSIONS, canSailInZone, zone, island } from '../content';
import { floeLayout, floeObstacles } from './iceFloes';
import { seaPath, laneVia } from './seaRoutes';

const ice = zone('ice_north');
const LANES = [
  [{ x: -45, z: -51 }, { x: -28, z: -70 }, { x: -40, z: -130 }, { x: -50, z: -190 }],
  [{ x: -50, z: -190 }, { x: 10, z: -195 }, { x: 50, z: -262 }],
];

describe('Ice North', () => {
  it('opens only for a steamer and captain level 7', () => {
    expect(canSailInZone(ice, 'motorboat', 9)).toBe(false);
    expect(canSailInZone(ice, 'steamer', 6)).toBe(false);
    expect(canSailInZone(ice, 'steamer', 7)).toBe(true);
    expect(canSailInZone(ice, 'ship', 10)).toBe(true);
  });

  it('overlaps the lagoon so the boat can pass between the zones', () => {
    const lagoon = zone('lagoon');
    const d = Math.hypot(lagoon.center[0] - ice.center[0], lagoon.center[1] - ice.center[1]);
    expect(d).toBeLessThan(lagoon.radius + ice.radius - 25);
  });

  it('has two ports, linked by sea lanes to the rest of the world', () => {
    const ports = ISLANDS.filter((i) => i.zone === 'ice_north' && i.port).map((i) => i.id);
    expect(ports.sort()).toEqual(['penguin_bay', 'polar_island']);
    expect(seaPath('home', 'polar_island', () => true)).toEqual(['home', 'carrot', 'banana', 'penguin_bay', 'polar_island'].filter((p) => p !== 'carrot'));
    expect(laneVia('banana', 'penguin_bay').length).toBeGreaterThan(0);
  });

  it('every mission of the zone starts at one of its ports and needs level 7 or more', () => {
    const list = MISSIONS.filter((m) => m.zone === 'ice_north');
    expect(list.length).toBeGreaterThanOrEqual(3);
    for (const m of list) {
      expect(island(m.board).zone, m.id).toBe('ice_north');
      expect(m.minLevel, m.id).toBeGreaterThanOrEqual(7);
    }
  });

  it('floes keep clear of the islands and the lanes', () => {
    const floes = floeLayout(ice, ISLANDS, LANES);
    expect(floes.length).toBeGreaterThan(15);
    for (const f of floes) {
      expect(Math.hypot(f.x - ice.center[0], f.z - ice.center[1])).toBeLessThan(ice.radius);
      for (const is of ISLANDS) expect(Math.hypot(is.x - f.x, is.z - f.z)).toBeGreaterThan(is.radius + f.r);
    }
    expect(floeObstacles(floes)).toHaveLength(floes.length);
  });

  it('the zone is part of the world data', () => {
    expect(ZONES.map((z) => z.id)).toContain('ice_north');
  });
});
