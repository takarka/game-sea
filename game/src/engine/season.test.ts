import { describe, it, expect } from 'vitest';
import { DEFAULT_SEASON, SEASONS, SEASON_IDS, isSeason, type SeasonLook } from '../content/seasons';
import { BOATS } from '../content';
import { mixValues } from './presets';
import { WeatherController } from './weather';
import { ZONES } from '../content';

describe('seasons', () => {
  it('every season has the same keys, valid colours and amounts in 0..1', () => {
    const keys = Object.keys(SEASONS.summer).sort();
    for (const id of SEASON_IDS) {
      const look = SEASONS[id] as SeasonLook;
      expect(Object.keys(look).sort()).toEqual(keys);
      for (const v of Object.values(look)) {
        if (typeof v === 'string') expect(v).toMatch(/^#[0-9a-f]{6}$/i);
        else { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
      }
    }
    expect(isSeason(DEFAULT_SEASON)).toBe(true);
    expect(isSeason('monsoon')).toBe(false);
  });

  it('winter snows and turns rain into snow; summer does not', () => {
    expect(SEASONS.winter.snowy).toBe(1);
    expect(SEASONS.winter.snowfall).toBeGreaterThan(0);
    expect(SEASONS.summer.snowy).toBe(0);
    expect(SEASONS.summer.snowfall).toBe(0);
  });

  it('blends halfway between two seasons', () => {
    const m = mixValues(SEASONS.summer as SeasonLook, SEASONS.winter as SeasonLook, 0.5);
    expect(m.grassAmt).toBeCloseTo((SEASONS.summer.grassAmt + SEASONS.winter.grassAmt) / 2);
    expect(m.snowfall).toBeCloseTo(SEASONS.winter.snowfall / 2);
  });
});

describe('big ships rock less', () => {
  it('sway falls as the boats grow', () => {
    const sway = BOATS.map((b) => b.sway ?? 1);
    expect(sway[sway.length - 1]).toBeLessThan(sway[0]);
    for (let i = 1; i < sway.length; i++) expect(sway[i]).toBeLessThanOrEqual(sway[i - 1]);
  });
});

describe('fog picked by hand', () => {
  const z = ZONES[0];
  const input = { x: z.center[0], z: z.center[1], captainLevel: 1, atSea: true, zones: ZONES };
  it('eases in, brings no rain, and eases out', () => {
    const c = new WeatherController(); c.setManual('fog');
    let w = c.update(0.1, input);
    for (let s = 0; s < 20; s += 0.1) w = c.update(0.1, input);
    expect(w.fog).toBe(1);
    expect(w.rain).toBe(0);
    c.setManual('calm');
    for (let s = 0; s < 20; s += 0.1) w = c.update(0.1, input);
    expect(w.fog).toBe(0);
  });
});
