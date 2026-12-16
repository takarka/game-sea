// Gerstner waves: the same parameters drive the GPU water and the CPU buoyancy.
import { ZONES } from '../content/zones';
import { smoothstep } from './noise';

export interface Wave { dir: [number, number]; amp: number; len: number; steep: number }
export const WAVES: Wave[] = [
  { dir: [1.0, 0.35], amp: 0.22, len: 16.0, steep: 0.55 },
  { dir: [0.6, -0.8], amp: 0.14, len: 9.0, steep: 0.5 },
  { dir: [-0.4, 0.9], amp: 0.09, len: 5.5, steep: 0.45 },
  { dir: [0.9, -0.2], amp: 0.05, len: 3.1, steep: 0.4 },
];
const PRE = WAVES.map((w) => {
  const l = Math.hypot(w.dir[0], w.dir[1]);
  const k = (2 * Math.PI) / w.len;
  return { dx: w.dir[0] / l, dz: w.dir[1] / l, k, c: Math.sqrt(9.8 / k) * 0.6, amp: w.amp, q: w.steep };
});
const WAVE_TRANSITION = 32;
const WAVE_ZONES = ZONES.filter((zone) => zone.waves !== 1);

export function waveScaleAt(x: number, z: number): number {
  let scale = 1;
  for (const { center, radius, waves } of WAVE_ZONES) {
    const inset = radius - Math.hypot(x - center[0], z - center[1]);
    scale += (waves - 1) * smoothstep(0, WAVE_TRANSITION, inset);
  }
  return scale;
}

export function waveHeight(x: number, z: number, t: number): number {
  let y = 0;
  for (const w of PRE) y += w.amp * Math.sin(w.k * (w.dx * x + w.dz * z - w.c * t));
  return y * waveScaleAt(x, z);
}
export function wavesGLSL(): string {
  const regionalScale = WAVE_ZONES.map(({ center, radius, waves }) =>
    `  waveScale += ${(waves - 1).toFixed(5)} * smoothstep(0.0, ${WAVE_TRANSITION.toFixed(1)}, ${radius.toFixed(2)} - distance(p, vec2(${center[0].toFixed(2)}, ${center[1].toFixed(2)})));`,
  );
  const gerstner = PRE.map((w) => `  gerstner(p, vec2(${w.dx.toFixed(5)}, ${w.dz.toFixed(5)}), ${w.amp.toFixed(4)} * waveScale, ${w.k.toFixed(5)}, ${w.c.toFixed(5)}, ${w.q.toFixed(3)}, t, pos, nrm);`);
  return ['  float waveScale = 1.0;', ...regionalScale, ...gerstner].join('\n');
}
