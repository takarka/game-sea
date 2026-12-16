export type Preset = typeof PRESETS.morning;
export type TimeOfDay = keyof typeof PRESETS;
// Time-of-day presets: bright, warm, kid-friendly take on a moody low-poly sea look.
export const PRESETS = {
  morning: {
    skyTop: '#6fb2e8', skyHorizon: '#fbe6d6', sunColor: '#fff0dc', sunIntensity: 2.4,
    sunAz: 40, sunEl: 30, hemiSky: '#cfe6ff', hemiGround: '#f0d2b0', hemiIntensity: 1.25,
    fog: '#e8e4ea', fogNear: 70, fogFar: 260,
    waterDeep: '#1d78a8', waterShallow: '#4fd6cf', foam: '#ffffff',
    bloom: 0.25, bloomThreshold: 0.9, saturation: 1.12, contrast: 1.04, tint: '#fff8f0', vignette: 0.25,
    exposure: 1.0, night: false, dark: 0,
  },
  day: {
    skyTop: '#4aa3ea', skyHorizon: '#d3eafb', sunColor: '#fffaf0', sunIntensity: 2.6,
    sunAz: 20, sunEl: 58, hemiSky: '#d6ecff', hemiGround: '#f3dfbf', hemiIntensity: 1.25,
    fog: '#dcecf7', fogNear: 80, fogFar: 280,
    waterDeep: '#1a76ad', waterShallow: '#52e0d3', foam: '#ffffff',
    bloom: 0.2, bloomThreshold: 0.9, saturation: 1.12, contrast: 1.04, tint: '#ffffff', vignette: 0.2,
    exposure: 1.0, night: false, dark: 0,
  },
  sunset: {
    skyTop: '#5571b9', skyHorizon: '#ffae70', sunColor: '#ffb67a', sunIntensity: 2.8,
    sunAz: 200, sunEl: 14, hemiSky: '#a9b7ef', hemiGround: '#f3a77d', hemiIntensity: 1.0,
    fog: '#f4a983', fogNear: 60, fogFar: 230,
    waterDeep: '#2a5a8e', waterShallow: '#56c2b6', foam: '#fff3e6',
    bloom: 0.45, bloomThreshold: 0.8, saturation: 1.15, contrast: 1.06, tint: '#fff1e2', vignette: 0.32,
    exposure: 1.0, night: false, dark: 0.3,
  },
  night: {
    skyTop: '#0a1436', skyHorizon: '#2d417a', sunColor: '#a8bcff', sunIntensity: 0.55,
    sunAz: 160, sunEl: 38, hemiSky: '#3d5aa8', hemiGround: '#1b2440', hemiIntensity: 1.05,
    fog: '#1f2d5a', fogNear: 45, fogFar: 200,
    waterDeep: '#0c2a4c', waterShallow: '#1f7f8c', foam: '#6f9cc0',
    bloom: 0.7, bloomThreshold: 0.85, saturation: 1.1, contrast: 1.05, tint: '#e9eeff', vignette: 0.4,
    exposure: 1.15, night: true, dark: 1,
  },
};

/** Order shown in the sky panel. `dark` (0..1) drives night-only things: window glow, gulls, moonlit water. */
export const TIMES = ['morning', 'day', 'sunset', 'night'] as const satisfies readonly TimeOfDay[];
export const DEFAULT_TIME: TimeOfDay = 'morning';
export const isTimeOfDay = (v: unknown): v is TimeOfDay => typeof v === 'string' && (TIMES as readonly string[]).includes(v);

const hex = (c: string): [number, number, number] => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const mixHex = (a: string, b: string, t: number) => {
  const x = hex(a), y = hex(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
};

/** Blends two flat records of numbers, #colours and flags (flags flip at the middle). */
export function mixValues<T extends object>(a: T, b: T, t: number): T {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(a)) {
    const x = (a as Record<string, unknown>)[key], y = (b as Record<string, unknown>)[key];
    out[key] = typeof x === 'number' ? x + ((y as number) - x) * t
      : typeof x === 'string' ? mixHex(x, y as string, t)
        : t < 0.5 ? x : y;
  }
  return out as T;
}

/** A preset part-way between two others (t 0..1): numbers and #colours blend, `night` flips at the middle. */
export function mixPreset(a: Preset, b: Preset, t: number): Preset {
  return mixValues(a, b, t);
}

/** Unit vector towards the sun (x east, y up, z south = behind the camera). */
export function sunDirOf(P: Pick<Preset, 'sunAz' | 'sunEl'>): { x: number; y: number; z: number } {
  const az = (P.sunAz * Math.PI) / 180, el = (P.sunEl * Math.PI) / 180;
  return { x: Math.cos(el) * Math.sin(az), y: Math.sin(el), z: Math.cos(el) * Math.cos(az) };
}
