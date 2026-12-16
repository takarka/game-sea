import { describe, it, expect } from 'vitest';
import { DEFAULT_TIME, PRESETS, TIMES, isTimeOfDay, mixPreset, sunDirOf, type Preset } from './presets';

const P = (id: keyof typeof PRESETS) => PRESETS[id] as Preset;

describe('time of day presets', () => {
  it('has a preset for every time shown in the panel, with the same keys', () => {
    const keys = Object.keys(PRESETS.morning).sort();
    for (const id of TIMES) expect(Object.keys(PRESETS[id]).sort()).toEqual(keys);
    expect(isTimeOfDay(DEFAULT_TIME)).toBe(true);
    expect(isTimeOfDay('noon')).toBe(false);
  });

  it('mixPreset returns the ends at t=0 and t=1', () => {
    expect(mixPreset(P('morning'), P('night'), 0)).toEqual(P('morning'));
    expect(mixPreset(P('morning'), P('night'), 1)).toEqual(P('night'));
  });

  it('blends numbers and colours halfway', () => {
    const m = mixPreset(P('day'), P('night'), 0.5);
    expect(m.sunIntensity).toBeCloseTo((P('day').sunIntensity + P('night').sunIntensity) / 2);
    expect(m.dark).toBeCloseTo(0.5);
    expect(m.skyTop).toMatch(/^#[0-9a-f]{6}$/);
    expect(mixPreset(P('day'), P('night'), 0.2).night).toBe(false);
    expect(mixPreset(P('day'), P('night'), 0.8).night).toBe(true);
  });

  it('only the night is dark, and the sun direction is a unit vector above the horizon', () => {
    expect(P('night').dark).toBe(1);
    for (const id of ['morning', 'day'] as const) expect(P(id).dark).toBe(0);
    for (const id of TIMES) {
      const d = sunDirOf(P(id));
      expect(Math.hypot(d.x, d.y, d.z)).toBeCloseTo(1);
      expect(d.y).toBeGreaterThan(0);
    }
  });
});
