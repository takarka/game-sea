import type { IslandDef, ZoneDef } from '../content/types';
import { islandExtent, makeTerrain } from '../engine/terrain';

/** World rectangle the sea chart shows (x east, z south), metres. */
export interface MapBounds { x: number; z: number; w: number; h: number }

/** All zones plus a small margin. */
export function mapBounds(zones: readonly ZoneDef[], margin = 6): MapBounds {
  const x0 = Math.min(...zones.map((z) => z.center[0] - z.radius)) - margin;
  const x1 = Math.max(...zones.map((z) => z.center[0] + z.radius)) + margin;
  const z0 = Math.min(...zones.map((z) => z.center[1] - z.radius)) - margin;
  const z1 = Math.max(...zones.map((z) => z.center[1] + z.radius)) + margin;
  return { x: x0, z: z0, w: x1 - x0, h: z1 - z0 };
}

export interface Grid { v: Float32Array; nx: number; ny: number; x0: number; z0: number; step: number }

/**
 * Samples a height function on a regular grid. Only cells near an island are evaluated
 * (the rest is deep sea), and the outer ring is forced to deep sea so every contour closes.
 */
export function sampleGrid(height: (x: number, z: number) => number, b: MapBounds, step: number,
  boxes: { x: number; z: number; r: number }[]): Grid {
  const nx = Math.ceil(b.w / step) + 3, ny = Math.ceil(b.h / step) + 3;
  const x0 = b.x - step, z0 = b.z - step;
  const v = new Float32Array(nx * ny).fill(-5);
  for (const box of boxes) {
    const i0 = Math.max(1, Math.floor((box.x - box.r - x0) / step)), i1 = Math.min(nx - 2, Math.ceil((box.x + box.r - x0) / step));
    const j0 = Math.max(1, Math.floor((box.z - box.r - z0) / step)), j1 = Math.min(ny - 2, Math.ceil((box.z + box.r - z0) / step));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * nx + i;
      if (v[k] === -5) v[k] = height(x0 + i * step, z0 + j * step);
    }
  }
  return { v, nx, ny, x0, z0, step };
}

/**
 * Marching squares: closed outlines where the grid crosses `level`.
 * Returns loops as flat [x0, z0, x1, z1, ...] arrays in world units.
 */
export function contours(g: Grid, level: number): number[][] {
  const { v, nx, ny, x0, z0, step } = g;
  const pts = new Map<number, [number, number]>();
  const adj = new Map<number, number[]>();
  // edge ids: horizontal edge from sample (i,j) to (i+1,j) = 2k, vertical (i,j)→(i,j+1) = 2k+1
  const point = (e: number) => {
    let p = pts.get(e);
    if (p) return p;
    const k = e >> 1, i = k % nx, j = (k - i) / nx;
    const a = v[k], b = e & 1 ? v[k + nx] : v[k + 1];
    const t = (level - a) / (b - a);
    p = e & 1 ? [x0 + i * step, z0 + (j + t) * step] : [x0 + (i + t) * step, z0 + j * step];
    pts.set(e, p);
    return p;
  };
  const link = (e1: number, e2: number) => {
    point(e1); point(e2);
    (adj.get(e1) ?? adj.set(e1, []).get(e1)!).push(e2);
    (adj.get(e2) ?? adj.set(e2, []).get(e2)!).push(e1);
  };
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const k = j * nx + i;
    const a = v[k] > level, b = v[k + 1] > level, c = v[k + nx + 1] > level, d = v[k + nx] > level;
    if (a === b && b === c && c === d) continue;
    const top = 2 * k, bottom = 2 * (k + nx), left = 2 * k + 1, right = 2 * (k + 1) + 1;
    const cross: number[] = [];
    if (a !== b) cross.push(top);
    if (b !== c) cross.push(right);
    if (d !== c) cross.push(bottom);
    if (a !== d) cross.push(left);
    if (cross.length === 2) link(cross[0], cross[1]);
    else {
      const centre = (v[k] + v[k + 1] + v[k + nx + 1] + v[k + nx]) / 4 > level;
      if (a !== centre) { link(left, top); link(right, bottom); } else { link(top, right); link(bottom, left); }
    }
  }
  const loops: number[][] = [];
  const seen = new Set<number>();
  for (const start of adj.keys()) {
    if (seen.has(start)) continue;
    const loop: number[] = [];
    let prev = -1, cur = start;
    while (cur !== undefined && !seen.has(cur)) {
      seen.add(cur);
      const p = pts.get(cur)!;
      loop.push(p[0], p[1]);
      const n = adj.get(cur)!;
      const next = n[0] !== prev ? n[0] : n[1];
      prev = cur; cur = next;
    }
    if (loop.length >= 8) loops.push(loop);
  }
  return loops;
}

/** One pass of Chaikin corner cutting on a closed loop: softer, hand-drawn looking shores. */
function chaikin(l: number[]): number[] {
  const out: number[] = [];
  const n = l.length / 2;
  for (let i = 0; i < n; i++) {
    const ax = l[2 * i], az = l[2 * i + 1], bx = l[(2 * i + 2) % l.length], bz = l[(2 * i + 3) % l.length];
    out.push(ax * 0.75 + bx * 0.25, az * 0.75 + bz * 0.25, ax * 0.25 + bx * 0.75, az * 0.25 + bz * 0.75);
  }
  return out;
}

export function loopPath(loop: number[]): string {
  const l = chaikin(loop);
  let d = `M${l[0].toFixed(1)} ${l[1].toFixed(1)}`;
  for (let i = 2; i < l.length; i += 2) d += `L${l[i].toFixed(1)} ${l[i + 1].toFixed(1)}`;
  return d + 'Z';
}

/** SVG paths of one island, from the outermost (shallows) to the hill tops. */
export interface IslandCoast { id: string; volcanic: boolean; shallow: string; sand: string; grass: string; hill: string }

/** Contour heights: shallow water ring, shore line (sand), grass, hills / volcano cone. */
export const COAST_LEVELS = { shallow: -1.6, sand: 0.3, grass: 1.1, hill: 3.6 } as const;

let cache: { islands: readonly IslandDef[]; coasts: IslandCoast[] } | null = null;

/**
 * Coastlines traced from the same height function the 3D islands are built from, so the chart
 * follows whatever island shapes exist. Computed once per island list (a few ms) and cached.
 */
export function islandCoasts(islands: readonly IslandDef[], b: MapBounds, step = 1.25): IslandCoast[] {
  if (cache?.islands === islands) return cache.coasts;
  const height = makeTerrain(islands as IslandDef[]);
  const reach = islands.map((is) => ({ is, r: islandExtent(is) }));
  const grid = sampleGrid(height, b, step, reach.map(({ is, r }) => ({ x: is.x, z: is.z, r: r * 1.6 + 10 })));
  const owner = (loop: number[]) => {
    let best = reach[0], bd = Infinity;
    for (const c of reach) {
      const d = Math.hypot(loop[0] - c.is.x, loop[1] - c.is.z) - c.r;
      if (d < bd) { bd = d; best = c; }
    }
    return best.is.id;
  };
  const coasts = new Map<string, IslandCoast>(islands.map((is) => [is.id, {
    id: is.id, volcanic: is.terrain === 'volcanic', shallow: '', sand: '', grass: '', hill: '',
  }]));
  for (const key of Object.keys(COAST_LEVELS) as (keyof typeof COAST_LEVELS)[]) {
    for (const loop of contours(grid, COAST_LEVELS[key])) coasts.get(owner(loop))![key] += loopPath(loop);
  }
  cache = { islands, coasts: [...coasts.values()] };
  return cache.coasts;
}
