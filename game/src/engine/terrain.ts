import * as THREE from 'three';
import { fbm, smoothstep, mulberry } from './noise';
import type { IslandDef, ZoneDef } from '../content/types';

/** Height of the land / seabed at (x, z). Negative = under water. */
export function makeTerrain(islands: IslandDef[]) {
  const list = islands.map((i) => ({ ...i, reach: i.radius * 1.6 + 8 }));
  function height(x: number, z: number): number {
    let hmax = -5;
    for (const is of list) {
      const dx = x - is.x, dz = z - is.z;
      if (Math.abs(dx) > is.reach || Math.abs(dz) > is.reach) continue;
      let d = Math.hypot(dx, dz) / is.radius;
      d += (fbm((x + is.seed * 17) * 0.07, (z - is.seed * 9) * 0.07) - 0.5) * 0.38;
      const f = 1 - d;
      let e: number;
      if (f > 0) {
        e = -0.5 + is.height * Math.pow(smoothstep(0, 1, f * 1.25), 1.35);
        e += (fbm(x * 0.12 + is.seed, z * 0.12) - 0.5) * 1.8 * smoothstep(0.15, 0.6, f);
        if (is.terrain === 'volcanic') {
          const cone = Math.max(0, 1 - Math.hypot(dx, dz) / (is.radius * 0.74));
          e += 14 * cone - 3.2 * smoothstep(0.76, 1, cone);
        }
      } else e = -0.5 + f * 9;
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
};

/** Flat-shaded low-poly land mesh with vertex colours, one per island (cheap culling). */
export function buildIslandMesh(is: IslandDef, height: HeightFn, flatten: (x: number, z: number, y: number) => number): THREE.Mesh {
  const size = is.radius * 3.2 + 16;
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
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i += 3) {
    const y = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
    const x = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
    const z = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    const ny = nrm.getY(i);
    const n = fbm(x * 0.15, z * 0.15);
    if (y < -0.1) c.copy(COL.under);
    else if (y < 0.35) c.copy(is.terrain === 'volcanic' ? COL.ash : COL.wetSand);
    else if (y < 1.0) c.copy(is.terrain === 'volcanic' ? COL.basalt : COL.sand);
    else if (is.terrain === 'volcanic' && y > 2.5) c.copy(n > 0.58 ? COL.rust : n > 0.42 ? COL.basalt : COL.basaltDark);
    else if (ny < 0.72 && y > 1.6) c.copy(n > 0.5 ? COL.rock : COL.rockDark);
    else c.copy(n > 0.55 ? COL.grassA : n > 0.4 ? COL.grassB : COL.grassDark);
    for (let k = 0; k < 3; k++) c.toArray(col, (i + k) * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 }));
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
  const rnd = mulberry(7);
  const o = new THREE.Object3D();
  for (const is of islands) {
    let placed = 0, tries = 0;
    while (placed < is.trees && tries < is.trees * 25) {
      tries++;
      const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * is.radius * 0.9;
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
