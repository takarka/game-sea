import { describe, expect, it } from 'vitest';
import { ISLANDS, ZONES } from '../content';
import { contours, islandCoasts, mapBounds, sampleGrid } from './mapCoast';

describe('sea chart coastlines', () => {
  it('traces one closed loop around a round hill at the right radius', () => {
    const b = { x: -20, z: -20, w: 40, h: 40 };
    const g = sampleGrid((x, z) => 10 - Math.hypot(x, z), b, 1, [{ x: 0, z: 0, r: 30 }]);
    const loops = contours(g, 0);
    expect(loops).toHaveLength(1);
    for (let i = 0; i < loops[0].length; i += 2) {
      expect(Math.hypot(loops[0][i], loops[0][i + 1])).toBeCloseTo(10, 0);
    }
  });

  it('gives every island a shore outline and is cached', () => {
    const b = mapBounds(ZONES);
    const coasts = islandCoasts(ISLANDS, b);
    expect(coasts).toHaveLength(ISLANDS.length);
    for (const c of coasts) expect(c.sand, c.id).toMatch(/^M.*Z$/);
    expect(islandCoasts(ISLANDS, b)).toBe(coasts);
  });
});
