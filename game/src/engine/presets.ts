export type Preset = typeof PRESETS.morning;
// Time-of-day presets: bright, warm, kid-friendly take on a moody low-poly sea look.
export const PRESETS = {
  morning: {
    skyTop: '#6fb2e8', skyHorizon: '#fbe6d6', sunColor: '#fff0dc', sunIntensity: 2.4,
    sunAz: 120, sunEl: 24, hemiSky: '#cfe6ff', hemiGround: '#f0d2b0', hemiIntensity: 1.25,
    fog: '#e8e4ea', fogNear: 70, fogFar: 260,
    waterDeep: '#1d78a8', waterShallow: '#4fd6cf', foam: '#ffffff',
    bloom: 0.25, bloomThreshold: 0.9, saturation: 1.12, contrast: 1.04, tint: '#fff8f0', vignette: 0.25,
    exposure: 1.0, night: false,
  },
  sunset: {
    skyTop: '#5571b9', skyHorizon: '#ffae70', sunColor: '#ffb67a', sunIntensity: 2.8,
    sunAz: 250, sunEl: 9, hemiSky: '#a9b7ef', hemiGround: '#f3a77d', hemiIntensity: 1.0,
    fog: '#f4a983', fogNear: 60, fogFar: 230,
    waterDeep: '#2a5a8e', waterShallow: '#56c2b6', foam: '#fff3e6',
    bloom: 0.45, bloomThreshold: 0.8, saturation: 1.15, contrast: 1.06, tint: '#fff1e2', vignette: 0.32,
    exposure: 1.0, night: false,
  },
  night: {
    skyTop: '#0a1436', skyHorizon: '#2d417a', sunColor: '#a8bcff', sunIntensity: 0.55,
    sunAz: 200, sunEl: 35, hemiSky: '#3d5aa8', hemiGround: '#1b2440', hemiIntensity: 1.05,
    fog: '#1f2d5a', fogNear: 45, fogFar: 200,
    waterDeep: '#0c2a4c', waterShallow: '#1f7f8c', foam: '#6f9cc0',
    bloom: 0.7, bloomThreshold: 0.85, saturation: 1.1, contrast: 1.05, tint: '#e9eeff', vignette: 0.4,
    exposure: 1.15, night: true,
  },
};
