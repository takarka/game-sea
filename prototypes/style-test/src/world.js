import * as THREE from 'three';
import { fbm, smoothstep, mulberry } from './noise.js';

export const ISLANDS = [
  { x: 20, z: -16, r: 24, h: 6.5, seed: 3, trees: 70 },   // port island
  { x: 40, z: 12, r: 7, h: 3.0, seed: 11, trees: 3 },     // lighthouse islet
  { x: -18, z: -78, r: 30, h: 13, seed: 23, trees: 160 }, // far forest island
  { x: 70, z: -60, r: 20, h: 9, seed: 37, trees: 80 },    // far east island
  { x: -20, z: -2, r: 6, h: 1.8, seed: 51, trees: 4 },    // small islet
];
export const ROCKS = [
  { x: -24, z: 2, s: 1.4 }, { x: -21, z: 5, s: 0.8 }, { x: 50, z: 2, s: 1.2 },
  { x: 30, z: 28, s: 1.0 }, { x: -6, z: -16, s: 0.9 },
];

export function terrainHeight(x, z) {
  let hmax = -5;
  for (const is of ISLANDS) {
    const dx = x - is.x, dz = z - is.z;
    let d = Math.hypot(dx, dz) / is.r;
    d += (fbm((x + is.seed * 17) * 0.07, (z - is.seed * 9) * 0.07) - 0.5) * 0.38;
    const f = 1 - d;
    let e;
    if (f > 0) {
      e = -0.5 + is.h * Math.pow(smoothstep(0, 1, f * 1.25), 1.35);
      e += (fbm(x * 0.12 + is.seed, z * 0.12) - 0.5) * 1.8 * smoothstep(0.15, 0.6, f);
    } else e = -0.5 + f * 9;
    hmax = Math.max(hmax, e);
  }
  return Math.max(hmax, -5);
}
function rockBump(x, z) {
  let h = -5;
  for (const r of ROCKS) {
    const d = Math.hypot(x - r.x, z - r.z) / (r.s * 1.1);
    if (d < 1.15) h = Math.max(h, 0.5 * r.s * (1 - d) - 0.05);
  }
  return h;
}
export function seabed(x, z) { return Math.max(terrainHeight(x, z), rockBump(x, z)); }

const C = (h) => new THREE.Color(h);
const COL = {
  wetSand: C('#d6b273'), sand: C('#f3d995'), grassA: C('#8fca5c'), grassB: C('#62ad4f'),
  grassDark: C('#4b9447'), rock: C('#a39a8c'), rockDark: C('#857d72'), under: C('#c9a96c'),
};

export function buildTerrain() {
  const size = 260, seg = 120;
  const g = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = terrainHeight(p.getX(i), p.getZ(i));
    // sink the seabed below wave troughs so it never pokes through the water
    p.setY(i, y >= 0.05 ? y : y - 0.7 * smoothstep(0.05, -0.4, y));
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
    else if (y < 0.35) c.copy(COL.wetSand);
    else if (y < 1.0) c.copy(COL.sand);
    else if (ny < 0.72 && y > 1.6) c.copy(n > 0.5 ? COL.rock : COL.rockDark);
    else c.copy(n > 0.55 ? COL.grassA : n > 0.4 ? COL.grassB : COL.grassDark);
    for (let k = 0; k < 3; k++) c.toArray(col, (i + k) * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 }));
  mesh.receiveShadow = true; mesh.castShadow = true;
  return mesh;
}

// Seabed depth baked into a texture that the water shader reads (shore colour + foam).
export const DEPTH_EXTENT = 130;
export function buildDepthTexture() {
  const N = 512, data = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = -DEPTH_EXTENT + (i + 0.5) / N * DEPTH_EXTENT * 2;
    const z = -DEPTH_EXTENT + (j + 0.5) / N * DEPTH_EXTENT * 2;
    const depth = Math.min(8, Math.max(0, -seabed(x, z)));
    const o = (j * N + i) * 4;
    data[o] = Math.round(depth / 8 * 255); data[o + 1] = 0; data[o + 2] = 0; data[o + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.needsUpdate = true;
  return tex;
}

function slopeOk(x, z) {
  const e = 0.6;
  const dx = terrainHeight(x + e, z) - terrainHeight(x - e, z);
  const dz = terrainHeight(x, z + e) - terrainHeight(x, z - e);
  return Math.hypot(dx, dz) / (2 * e) < 0.8;
}

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.9, ...o });

export function buildTrees(avoid) {
  const group = new THREE.Group();
  const trunkM = mat('#8a5a35');
  const leafMs = ['#5aa64a', '#6fbb52', '#4c9846', '#7cc45a'].map((c) => mat(c));
  const pineMs = ['#3f8a4e', '#4a9a56', '#357a47'].map((c) => mat(c));
  const rnd = mulberry(7);
  for (const is of ISLANDS) {
    let placed = 0, tries = 0;
    while (placed < is.trees && tries < is.trees * 20) {
      tries++;
      const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * is.r * 0.85;
      const x = is.x + Math.cos(a) * rr, z = is.z + Math.sin(a) * rr;
      const y = terrainHeight(x, z);
      if (y < 1.3 || !slopeOk(x, z)) continue;
      if (avoid.some((p) => Math.hypot(p.x - x, p.z - z) < p.r)) continue;
      const s = 0.7 + rnd() * 0.7;
      const t = new THREE.Group();
      if (rnd() < 0.55) {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 1.2, 5), trunkM);
        trunk.position.y = 0.6; t.add(trunk);
        const leaf = leafMs[Math.floor(rnd() * leafMs.length)];
        const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95, 0), leaf);
        crown.position.y = 1.7; crown.scale.set(1, 1.1, 1); crown.rotation.set(rnd(), rnd(), rnd()); t.add(crown);
        if (rnd() < 0.6) {
          const c2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 0), leaf);
          c2.position.set(0.5, 1.3, 0.2); t.add(c2);
        }
      } else {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.8, 5), trunkM);
        trunk.position.y = 0.4; t.add(trunk);
        const pm = pineMs[Math.floor(rnd() * pineMs.length)];
        for (let k = 0; k < 3; k++) {
          const cone = new THREE.Mesh(new THREE.ConeGeometry(0.9 - k * 0.22, 1.1, 6), pm);
          cone.position.y = 1.0 + k * 0.6; cone.rotation.y = rnd(); t.add(cone);
        }
      }
      t.position.set(x, y - 0.1, z); t.scale.setScalar(s); t.rotation.y = rnd() * 6.28;
      t.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
      group.add(t); placed++;
    }
  }
  return group;
}

export function buildRocks() {
  const g = new THREE.Group();
  const ms = [mat('#9a9488'), mat('#b1aa9c'), mat('#867f74')];
  const rnd = mulberry(99);
  for (const r of ROCKS) {
    for (let k = 0; k < 3; k++) {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r.s * (k === 0 ? 1 : 0.55), 0), ms[k % 3]);
      m.position.set(r.x + (k ? (rnd() - 0.5) * r.s * 2 : 0), -0.1 + (k ? -0.15 : 0.1), r.z + (k ? (rnd() - 0.5) * r.s * 2 : 0));
      m.scale.y = 0.7; m.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
      m.castShadow = true; m.receiveShadow = true; g.add(m);
    }
  }
  return g;
}
