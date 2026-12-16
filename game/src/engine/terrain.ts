import * as THREE from 'three';
import { fbm, smoothstep, mulberry } from './noise';
import type { IslandDef, IslandLobe, ZoneDef } from '../content/types';
import { LAND, floraMaterials, seasonedMaterial } from './season';

/** Polynomial smooth maximum: like Math.max, but blends two lobes into one rounded outline. */
function smax(a: number, b: number, k: number) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * 0.25;
}

interface Lobe { cx: number; cz: number; cos: number; sin: number; irx: number; irz: number; h: number }
function lobesOf(is: IslandDef) {
  const all = is.lobes?.length ? is.lobes : [{ x: 0, z: 0, rx: is.radius, rz: is.radius }];
  const make = (l: IslandLobe): Lobe => ({
    cx: l.x, cz: l.z, cos: Math.cos(l.rot ?? 0), sin: Math.sin(l.rot ?? 0), irx: 1 / l.rx, irz: 1 / l.rz, h: l.h ?? 1,
  });
  return { land: all.filter((l) => !l.cut).map(make), cuts: all.filter((l) => l.cut).map(make) };
}
/** 1 at the lobe centre, 0 on its outline, negative outside (in units of the lobe size). */
function lobeF(l: Lobe, dx: number, dz: number) {
  const lx = dx - l.cx, lz = dz - l.cz;
  const u = (lx * l.cos + lz * l.sin) * l.irx, v = (-lx * l.sin + lz * l.cos) * l.irz;
  return 1 - Math.sqrt(u * u + v * v);
}

/** How far land of an island reaches from its centre (metres): the larger of `radius` and the lobes. */
export function islandExtent(is: IslandDef): number {
  let r = is.radius;
  for (const l of is.lobes ?? []) if (!l.cut) r = Math.max(r, Math.hypot(l.x, l.z) + Math.max(l.rx, l.rz));
  return r;
}

/**
 * Height of the land / seabed at (x, z). Negative = under water.
 * Each island is a smooth union of elliptical lobes, minus its `cut` lobes (bays), with a noisy
 * edge; the land rises from the shore by `height` × lobe `h`. Volcanic islands get a crater cone.
 */
export function makeTerrain(islands: IslandDef[]) {
  const list = islands.map((i) => ({ ...i, reach: islandExtent(i) * 1.6 + 8, ...lobesOf(i) }));
  function height(x: number, z: number): number {
    let hmax = -5;
    for (const is of list) {
      const dx = x - is.x, dz = z - is.z;
      if (Math.abs(dx) > is.reach || Math.abs(dz) > is.reach) continue;
      const n = (fbm((x + is.seed * 17) * 0.07, (z - is.seed * 9) * 0.07) - 0.5) * 0.38;
      let F = -Infinity, H = 0;
      for (const l of is.land) {
        const f = lobeF(l, dx, dz) - n;
        F = F === -Infinity ? f : smax(F, f, 0.25);
        if (f > 0) H = Math.max(H, l.h * Math.pow(smoothstep(0, 1, f * 1.25), 1.35));
      }
      const land = F;
      for (const c of is.cuts) F = -smax(-F, lobeF(c, dx, dz), 0.2); // smooth min(F, -inside)
      if (F < land && land > 0) H *= Math.max(0, F) / land; // slopes run down into a bay
      let e: number;
      if (F > 0) {
        e = -0.5 + is.height * H;
        e += (fbm(x * 0.12 + is.seed, z * 0.12) - 0.5) * 1.8 * smoothstep(0.15, 0.6, F);
        if (is.terrain === 'volcanic') {
          const cone = Math.max(0, 1 - Math.hypot(dx, dz) / (is.radius * 0.74));
          e += 14 * cone - 3.2 * smoothstep(0.76, 1, cone);
        }
      } else e = -0.5 + F * 9;
      hmax = Math.max(hmax, e);
    }
    return Math.max(hmax, -5);
  }
  return height;
}
export type HeightFn = ReturnType<typeof makeTerrain>;

const C = (h: string) => new THREE.Color(h);
const COL = {
  wetSand: C('#d6b273'), sand: C('#f3d995'), grassA: C('#8fca5c'), grassB: C('#62ad4f'),
  grassDark: C('#4b9447'), rock: C('#a39a8c'), rockDark: C('#857d72'), under: C('#c9a96c'),
  ash: C('#a18d76'), basalt: C('#88776e'), basaltDark: C('#6d6473'), rust: C('#b58167'),
  soil: C('#9b6a42'), leafRow: C('#3f9a3c'),
};

/** Flat-shaded low-poly land mesh with vertex colours, one per island (cheap culling). */
export function buildIslandMesh(is: IslandDef, height: HeightFn, flatten: (x: number, z: number, y: number) => number): THREE.Mesh {
  const size = islandExtent(is) * 3.2 + 16;
  const seg = Math.min(110, Math.max(30, Math.round(size / 1.6)));
  const g = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2);
  g.translate(is.x, 0, is.z);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    let y = flatten(x, z, height(x, z));
    p.setY(i, y >= 0.05 ? y : y - 0.7 * smoothstep(0.05, -0.4, y)); // keep seabed below wave troughs
  }
  const geo = g.toNonIndexed();
  geo.computeVertexNormals();
  const pos = geo.attributes.position, nrm = geo.attributes.normal;
  const col = new Float32Array(pos.count * 3);
  const season = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i += 3) {
    const y = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
    const x = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
    const z = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    const ny = nrm.getY(i);
    const n = fbm(x * 0.15, z * 0.15);
    let kind: number = LAND.grass;
    if (y < -0.1) { c.copy(COL.under); kind = LAND.other; }
    else if (y < 0.35) { c.copy(is.terrain === 'volcanic' ? COL.ash : COL.wetSand); kind = LAND.other; }
    else if (y < 1.0) { c.copy(is.terrain === 'volcanic' ? COL.basalt : COL.sand); kind = is.terrain === 'volcanic' ? LAND.rock : LAND.sand; }
    else if (is.terrain === 'volcanic' && y > 2.5) { c.copy(n > 0.58 ? COL.rust : n > 0.42 ? COL.basalt : COL.basaltDark); kind = LAND.rock; }
    else if (ny < 0.72 && y > 1.6) { c.copy(n > 0.5 ? COL.rock : COL.rockDark); kind = LAND.rock; }
    else if (is.beds && ny > 0.9 && y > 1.2 && Math.hypot(x - is.x, z - is.z) < is.radius * 0.8 && n > 0.36) {
      // vegetable beds: brown furrows with green rows, slanted across the island
      const row = Math.floor((x * 0.82 + z * 0.57) / 1.5);
      c.copy(row % 2 ? COL.soil : (row % 4 === 0 ? COL.grassA : COL.leafRow)); kind = LAND.other;
    }
    else c.copy(n > 0.55 ? COL.grassA : n > 0.4 ? COL.grassB : COL.grassDark);
    const flat = (Math.sin(x * 12.9898 + z * 78.233 + is.seed) * 43758.5453) % 1;
    for (let k = 0; k < 3; k++) { season[(i + k) * 3] = kind; season[(i + k) * 3 + 1] = ny; season[(i + k) * 3 + 2] = Math.abs(flat); }
    for (let k = 0; k < 3; k++) c.toArray(col, (i + k) * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSeason', new THREE.BufferAttribute(season, 3));
  const mesh = new THREE.Mesh(geo, seasonedMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 })));
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}

/** Seabed depth baked into a texture for the water shader (shallow colour + shore foam). */
export function buildDepthTexture(zones: readonly ZoneDef[], height: HeightFn) {
  const N = 512, data = new Uint8Array(N * N * 4);
  const bounds = ([0, 1] as const).map((axis) => ({
    min: Math.min(...zones.map((zone) => zone.center[axis] - zone.radius)),
    max: Math.max(...zones.map((zone) => zone.center[axis] + zone.radius)),
  }));
  const [cx, cz] = bounds.map(({ min, max }) => (min + max) / 2);
  const ext = Math.max(...bounds.map(({ min, max }) => (max - min) / 2)) + 30;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = cx - ext + ((i + 0.5) / N) * ext * 2;
    const z = cz - ext + ((j + 0.5) / N) * ext * 2;
    const depth = Math.min(8, Math.max(0, -height(x, z)));
    const o = (j * N + i) * 4;
    data[o] = Math.round((depth / 8) * 255); data[o + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  return { tex, center: new THREE.Vector2(cx, cz), extent: ext };
}

const mat = (color: string) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.9 });

/** Trees as instanced meshes per kind (few draw calls — good for phones). */
export function buildFlora(islands: IslandDef[], height: HeightFn, avoid: { x: number; z: number; r: number }[]): THREE.Group {
  const group = new THREE.Group();
  type Part = { geo: THREE.BufferGeometry; mat: THREE.Material; m: THREE.Matrix4[] };
  const parts: Record<string, Part> = {
    trunk: { geo: new THREE.CylinderGeometry(0.12, 0.18, 1.2, 5).translate(0, 0.6, 0), mat: mat('#8a5a35'), m: [] },
    crown: { geo: new THREE.IcosahedronGeometry(0.95, 0).scale(1, 1.1, 1).translate(0, 1.7, 0), mat: mat('#5aa64a'), m: [] },
    crown2: { geo: new THREE.IcosahedronGeometry(0.95, 0).scale(1, 1.1, 1).translate(0, 1.7, 0), mat: mat('#7cc45a'), m: [] },
    pine: { geo: mergeCones(), mat: mat('#3f8a4e'), m: [] },
    palmTrunk: { geo: new THREE.CylinderGeometry(0.1, 0.16, 2.6, 5).translate(0, 1.3, 0), mat: mat('#a87a4c'), m: [] },
    palmLeaves: { geo: palmLeaves(), mat: mat('#4fae4a'), m: [] },
  };
  floraMaterials.crown = parts.crown.mat as THREE.MeshStandardMaterial; floraMaterials.crown2 = parts.crown2.mat as THREE.MeshStandardMaterial;
  floraMaterials.pine = parts.pine.mat as THREE.MeshStandardMaterial; floraMaterials.palmLeaves = parts.palmLeaves.mat as THREE.MeshStandardMaterial;
  const rnd = mulberry(7);
  const o = new THREE.Object3D();
  for (const is of islands) {
    let placed = 0, tries = 0;
    while (placed < is.trees && tries < is.trees * 25) {
      tries++;
      const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * islandExtent(is) * 0.9;
      const x = is.x + Math.cos(a) * rr, z = is.z + Math.sin(a) * rr;
      const y = height(x, z);
      if (y < 1.2) continue;
      if (avoid.some((p) => Math.hypot(p.x - x, p.z - z) < p.r)) continue;
      const s = 0.75 + rnd() * 0.7;
      o.position.set(x, y - 0.1, z); o.rotation.set(0, rnd() * 6.28, 0); o.scale.setScalar(s); o.updateMatrix();
      const m = o.matrix.clone();
      const kind = is.flora === 'mixed' || !is.flora ? (['leafy', 'pine', 'palm'] as const)[Math.floor(rnd() * 3)] : is.flora;
      if (kind === 'leafy') { parts.trunk.m.push(m); (rnd() < 0.5 ? parts.crown : parts.crown2).m.push(m); }
      else if (kind === 'pine') { parts.trunk.m.push(m); parts.pine.m.push(m); }
      else { parts.palmTrunk.m.push(m); parts.palmLeaves.m.push(m); }
      placed++;
    }
  }
  for (const p of Object.values(parts)) {
    if (!p.m.length) continue;
    const im = new THREE.InstancedMesh(p.geo, p.mat, p.m.length);
    p.m.forEach((m, i) => im.setMatrixAt(i, m));
    im.castShadow = true; im.receiveShadow = true;
    group.add(im);
  }
  return group;
}

function mergeCones(): THREE.BufferGeometry {
  const geos = [0, 1, 2].map((k) => new THREE.ConeGeometry(0.9 - k * 0.22, 1.1, 6).translate(0, 1.0 + k * 0.6, 0).toNonIndexed());
  return mergeNonIndexed(geos);
}
function palmLeaves(): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 6; k++) {
    const g = new THREE.ConeGeometry(0.35, 1.8, 3).rotateZ(-Math.PI / 2 - 0.5).translate(0.9, 2.45, 0).rotateY((k / 6) * Math.PI * 2);
    geos.push(g.toNonIndexed());
  }
  return mergeNonIndexed(geos);
}
function mergeNonIndexed(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const total = geos.reduce((a, g) => a + g.attributes.position.count, 0);
  const pos = new Float32Array(total * 3);
  let off = 0;
  for (const g of geos) { pos.set(g.attributes.position.array as Float32Array, off * 3); off += g.attributes.position.count; }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.computeVertexNormals();
  return out;
}
