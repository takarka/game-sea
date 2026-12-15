// Gerstner waves: the same parameters drive the GPU water and the CPU buoyancy.
export const WAVES = [
  { dir: [1.0, 0.35], amp: 0.22, len: 16.0, steep: 0.55 },
  { dir: [0.6, -0.8], amp: 0.14, len: 9.0, steep: 0.5 },
  { dir: [-0.4, 0.9], amp: 0.09, len: 5.5, steep: 0.45 },
  { dir: [0.9, -0.2], amp: 0.05, len: 3.1, steep: 0.4 },
];
export function norm(d) { const l = Math.hypot(d[0], d[1]); return [d[0] / l, d[1] / l]; }
export function waveHeight(x, z, t) {
  let y = 0;
  for (const w of WAVES) {
    const d = norm(w.dir), k = (2 * Math.PI) / w.len, c = Math.sqrt(9.8 / k) * 0.6;
    y += w.amp * Math.sin(k * (d[0] * x + d[1] * z - c * t));
  }
  return y;
}
export function wavesGLSL() {
  const lines = WAVES.map((w) => {
    const d = norm(w.dir), k = (2 * Math.PI) / w.len, c = Math.sqrt(9.8 / k) * 0.6;
    return `  gerstner(p, vec2(${d[0].toFixed(5)}, ${d[1].toFixed(5)}), ${w.amp.toFixed(4)}, ${k.toFixed(5)}, ${c.toFixed(5)}, ${w.steep.toFixed(3)}, t, pos, nrm);`;
  });
  return lines.join('\n');
}
