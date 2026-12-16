import { describe, expect, it } from 'vitest';
import { ISLANDS } from '../content';
import { SEA_LANES, laneVia, seaPath } from './seaRoutes';

const ports = ISLANDS.filter((i) => i.port).map((i) => i.id);

describe('sea lanes', () => {
  it('connect every port both ways', () => {
    expect(Object.keys(SEA_LANES).sort()).toEqual([...ports].sort());
    for (const [a, list] of Object.entries(SEA_LANES)) for (const b of list) expect(SEA_LANES[b]).toContain(a);
    for (const a of ports) for (const b of ports) expect(seaPath(a, b, () => true)).not.toBeNull();
  });

  it('finds the shortest chain and skips closed ports', () => {
    expect(seaPath('home', 'lighthouse', () => true)).toEqual(['home', 'bamboo', 'turtle_beach', 'lighthouse']);
    expect(seaPath('home', 'island_city', (p) => p !== 'fishing_village')).toBeNull();
    expect(seaPath('home', 'home', () => true)).toEqual(['home']);
  });

  it('reverses extra lane points for the way back', () => {
    expect(laneVia('home', 'banana')).toEqual([...laneVia('banana', 'home')].reverse());
    expect(laneVia('home', 'bamboo')).toEqual([]);
  });
});
