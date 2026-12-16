/**
 * Seasons (plan: "Погода, время суток и сезоны"). Pure data: a season is a look for the land and the air.
 * To add a season, add a record here and an icon + labels for it; nothing else changes.
 * Colours are `#rrggbb`, amounts are 0..1; the game blends from one season to the next over ~2.5 s.
 */
export interface SeasonLook {
  /** Grass is pulled towards this colour by `grassAmt` (shading of the original grass is kept). */
  grassTint: string; grassAmt: number;
  /** Sand (frost in winter). */
  sandTint: string; sandAmt: number;
  /** Snow on rock that faces up, 0..1. */
  rockSnow: number;
  /** Meadow flowers: pink, yellow and white patches on grass, 0..1. */
  flowers: number;
  /** Tree colours: leafy crowns (two tones), pines, palm leaves. */
  crown: string; crown2: string; pine: string; palm: string;
  /** The sea is tinted by `waterAmt` towards this colour (cold in winter). */
  waterTint: string; waterAmt: number;
  /** Things in the air, 0..1: snowflakes, falling leaves, petals, butterflies. */
  snowfall: number; leaves: number; petals: number; butterflies: number;
  /** 1 = rain turns into snow (and sounds softer). */
  snowy: number;
}

export const SEASONS = {
  summer: {
    grassTint: '#7cc45a', grassAmt: 0, sandTint: '#f3e0b0', sandAmt: 0, rockSnow: 0, flowers: 0.12,
    crown: '#5aa64a', crown2: '#7cc45a', pine: '#3f8a4e', palm: '#4fae4a',
    waterTint: '#ffffff', waterAmt: 0,
    snowfall: 0, leaves: 0, petals: 0, butterflies: 0.25, snowy: 0,
  },
  autumn: {
    grassTint: '#e6b04a', grassAmt: 0.85, sandTint: '#f0d49a', sandAmt: 0.25, rockSnow: 0, flowers: 0,
    crown: '#e07a2f', crown2: '#c9562b', pine: '#4a7f4a', palm: '#a3a845',
    waterTint: '#5a8fb0', waterAmt: 0.15,
    snowfall: 0, leaves: 0.6, petals: 0, butterflies: 0, snowy: 0,
  },
  winter: {
    grassTint: '#f2f7ff', grassAmt: 0.95, sandTint: '#e9f0f7', sandAmt: 0.7, rockSnow: 0.7, flowers: 0,
    crown: '#e6f0f7', crown2: '#d3e5f0', pine: '#cfe6e2', palm: '#9ed0c0',
    waterTint: '#9fc4dc', waterAmt: 0.3,
    snowfall: 0.4, leaves: 0, petals: 0, butterflies: 0, snowy: 1,
  },
  spring: {
    grassTint: '#92dc62', grassAmt: 0.55, sandTint: '#f3e0b0', sandAmt: 0, rockSnow: 0, flowers: 1,
    crown: '#8fd16a', crown2: '#f2a6c8', pine: '#4a9a58', palm: '#5cc25a',
    waterTint: '#ffffff', waterAmt: 0,
    snowfall: 0, leaves: 0, petals: 0.5, butterflies: 0.8, snowy: 0,
  },
} satisfies Record<string, SeasonLook>;

export type SeasonId = keyof typeof SEASONS;
/** Order shown in the sky panel. */
export const SEASON_IDS = ['summer', 'autumn', 'winter', 'spring'] as const satisfies readonly SeasonId[];
export const DEFAULT_SEASON: SeasonId = 'summer';
export const isSeason = (v: unknown): v is SeasonId => typeof v === 'string' && (SEASON_IDS as readonly string[]).includes(v);
