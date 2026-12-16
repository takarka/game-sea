import * as THREE from 'three';
import type { IslandDef, ZoneDef } from '../content/types';
import type { Obstacle } from './ports';
import { mulberry } from './noise';

/**
 * Ice floes of the Ice North: flat slabs and a few small icebergs bobbing on the waves.
 * They are soft obstacles (the boat is gently pushed round them, nothing breaks) and are kept
 * away from the islands and from the sea lanes between the ports, so the way is always open.
 */
export interface Floe { x: number; z: number; r: number; tall: boolean; yaw: number }

const distToSeg = (px: number, pz: number, a: { x: number; z: number }, b: { x: number; z: number }) => {
  const dx = b.x - a.x, dz = b.z - a.z, len2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / len2));
  return Math.hypot(px - (a.x + dx * t), pz - (a.z + dz * t));
};

/** Where the floes lie. `lanes` are open-water polylines that stay clear (width `clear` each side). */
export function floeLayout(zone: Pick<ZoneDef, 'center' | 'radius'>, islands: IslandDef[], lanes: { x: number; z: number }[][], count = 34, clear = 15): Floe[] {
  const rnd = mulberry(4242);
  const out: Floe[] = [];
  for (let tries = 0; out.length < count && tries < 3000; tries++) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * (zone.radius - 18);
    const x = zone.center[0] + Math.cos(a) * d, z = zone.center[1] + Math.sin(a) * d;
    if (z > zone.center[1] + zone.radius * 0.8) continue;            // keep the lagoon end open
    const r = 1.3 + rnd() * 2.2;
    if (islands.some((is) => Math.hypot(is.x - x, is.z - z) < is.radius + 17 + r)) continue;
    if (lanes.some((lane) => lane.some((p, i) => i > 0 && distToSeg(x, z, lane[i - 1], p) < clear + r))) continue;
    if (out.some((f) => Math.hypot(f.x - x, f.z - z) < f.r + r + 4)) continue;
    out.push({ x, z, r, tall: rnd() < 0.22, yaw: rnd() * 6.28 });
  }
  return out;
}

export const floeObstacles = (floes: Floe[]): Obstacle[] =>
  floes.map((f) => ({ a: { x: f.x, z: f.z }, b: { x: f.x, z: f.z }, r: f.r * 0.85 }));

const TOP = new THREE.MeshStandardMaterial({ color: '#f1f9fc', flatShading: true, roughness: 0.7 });
const SIDE = new THREE.MeshStandardMaterial({ color: '#bfe3f2', flatShading: true, roughness: 0.5 });
const SPIRE = new THREE.MeshStandardMaterial({ color: '#d6eef8', flatShading: true, roughness: 0.4 });

/** One floe: a flat slab (and for `tall` ones an ice spire on it). The origin is the waterline. */
export function makeFloe(f: Floe): THREE.Group {
  const g = new THREE.Group();
  const slab = new THREE.Mesh(new THREE.CylinderGeometry(f.r * 0.92, f.r, 0.7, 7), [SIDE, TOP, SIDE]);
  slab.scale.set(1, 1, 0.8 + (f.yaw % 1) * 0.35);
  slab.position.y = 0.05;
  g.add(slab);
  if (f.tall) {
    const spire = new THREE.Mesh(new THREE.ConeGeometry(f.r * 0.55, f.r * 2.2, 5), SPIRE);
    spire.position.set(f.r * 0.1, f.r * 1.1 + 0.3, 0);
    spire.rotation.z = 0.12;
    g.add(spire);
  }
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.rotation.order = 'YXZ';
  return g;
}
