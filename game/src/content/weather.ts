import type { ZoneDef } from './types';

/**
 * Weather tuning (GDD §8 level 6, §11 "Погода"). One number, the weather "level" 0..1, drives everything:
 * 0 calm · ~0.3 cloudy and windy · ~0.65 rain · 1 a gentle storm.
 */
export const WEATHER_MIN_LEVEL = 6;

/** The most a zone's weather may reach. Lagoon: light rain only (waves stay small); open sea: a gentle storm. */
export const ZONE_WEATHER_CAP: Record<string, number> = {
  lagoon: 0.5,
  green_islands: 0.72,
  open_sea: 1,
  ice_north: 0.6,
};
export const DEFAULT_WEATHER_CAP = 0.5;

/** Peak levels of a weather event. */
export const WEATHER_PEAK = { cloudy: 0.32, rain: 0.68, storm: 1 } as const;

/** Seconds (sailing time) of each phase of the cycle: mostly fair, an event every few minutes. */
export const WEATHER_CYCLE = {
  fair: [150, 240] as const,
  building: 18,
  event: [60, 110] as const,
  clearing: 16,
};
/** Time constant (s) of the smooth blend towards the target level: ~95 % in 15 s. */
export const WEATHER_BLEND_TAU = 5;
export const RAINBOW_SECONDS = 30;

/** Distance (m) over which the zone caps blend into each other at zone edges. */
export const WEATHER_ZONE_BLEND = 24;

export type ZoneLike = Pick<ZoneDef, 'id' | 'center' | 'radius'>;
