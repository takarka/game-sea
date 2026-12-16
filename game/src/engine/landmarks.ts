import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { IslandDef, LandmarkKind } from '../content/types';
import { islandExtent, type HeightFn } from './terrain';
import { stiltHouses, yawOf, STILT_HOUSE, type PortLayout, type V2 } from './ports';
import { mulberry } from './noise';

/**
 * One big low-poly landmark per port island (12–20 m, readable from across the zone), plus a few
 * rocks along the shores. Each landmark is merged into one or a few vertex-coloured meshes
 * (one draw call each), flat-shaded in the scene palette; only small parts are animated.
 * The lighthouse tower and the volcano steam live in `seaLandmarks.ts`.
 */
export interface Landmarks { group: THREE.Group; update(t: number): void }

type G = THREE.BufferGeometry;
interface Ctx { is: IslandDef; l: PortLayout; x: number; y: number; z: number; ground: HeightFn; low: boolean; rot: number }
interface Built { obj: THREE.Object3D; update?: (t: number) => void }

const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 });
const cyl = (rt: number, rb: number, h: number, seg = 8) => new THREE.CylinderGeometry(rt, rb, h, seg);
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const ico = (r: number, detail = 0) => new THREE.IcosahedronGeometry(r, detail);
const cone = (r: number, h: number, seg = 8) => new THREE.ConeGeometry(r, h, seg);

/** Non-indexed copy with one flat colour; ready to merge with other painted parts. */
function paint(g: G, color: string): G {
  const n = g.index ? g.toNonIndexed() : g;
  if (n !== g) g.dispose();
  n.deleteAttribute('uv');
  n.deleteAttribute('normal');
  const c = new THREE.Color(color), count = n.attributes.position.count, arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) c.toArray(arr, i * 3);
  n.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return n;
}
function mesh(parts: G[], mat: THREE.Material = MAT): THREE.Mesh {
  const g = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
/** A triangular roof prism along Z, apex up: `w` wide, `h` high, `len` long. */
const roof = (w: number, h: number, len: number) => cyl(1, 1, len, 3).rotateX(-Math.PI / 2).scale(w / 1.732, h / 1.5, 1).translate(0, h / 3, 0);

/** Soft smoke puffs rising from a point: one instanced draw call. */
function smoke(count: number, from: THREE.Vector3, rise: number, size: number, color = '#ece6dc'): Built {
  const geo = ico(1, 1);
  const im = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color, transparent: true, opacity: 0.6, depthWrite: false, flatShading: true }), count);
  im.frustumCulled = false;
  const o = new THREE.Object3D();
  return {
    obj: im,
    update(t) {
      for (let i = 0; i < count; i++) {
        const phase = (t * 0.16 + i / count) % 1;
        const fade = phase < 0.8 ? 1 : 1 - (phase - 0.8) / 0.2;
        o.position.set(from.x + phase * rise * 0.3 + Math.sin(phase * 6 + i) * 0.4, from.y + phase * rise, from.z + Math.cos(phase * 5 + i) * 0.4);
        o.scale.setScalar(size * (0.35 + phase * 1.4) * fade + 0.001);
        o.rotation.set(i, phase * 2, 0);
        o.updateMatrix();
        im.setMatrixAt(i, o.matrix);
      }
      im.instanceMatrix.needsUpdate = true;
    },
  };
}

/* ------------------------------------------------------------------ landmarks */

/** Home: a tall captain's flag pole with a waving red-and-white flag. */
function flag(): Built {
  const g = new THREE.Group();
  g.add(mesh([
    paint(cyl(1.4, 1.7, 0.8, 8).translate(0, 0.2, 0), '#9b9387'),
    paint(cyl(0.9, 1.1, 0.5, 8).translate(0, 0.8, 0), '#857d72'),
    paint(cyl(0.15, 0.26, 14, 8).translate(0, 7, 0), '#f4efe6'),
    paint(ico(0.45, 1).translate(0, 14.2, 0), '#f2c53d'),
  ]));
  const W = 5.4, H = 3.4;
  const geo = new THREE.PlaneGeometry(W, H, 12, 3).translate(W / 2, 0, 0).toNonIndexed();
  const pos = geo.attributes.position, base = Float32Array.from(pos.array as Float32Array);
  const col = new Float32Array(pos.count * 3), red = new THREE.Color('#e2483a'), white = new THREE.Color('#fff6e0'), gold = new THREE.Color('#f2c53d');
  for (let i = 0; i < pos.count; i += 3) {
    const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3, cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
    const k = Math.abs(cy) < H / 6 ? (cx < 1.4 ? gold : white) : red;
    for (let j = 0; j < 3; j++) k.toArray(col, (i + j) * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const cloth = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, roughness: 0.9 }));
  cloth.position.set(0.18, 12.1, 0);
  cloth.castShadow = true;
  g.add(cloth);
  return {
    obj: g,
    update(t) {
      for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3], k = x / W;
        pos.setZ(i, Math.sin(t * 3.2 - x * 1.1) * 0.45 * k);
        pos.setY(i, base[i * 3 + 1] - k * k * 0.35 + Math.sin(t * 2.1 - x * 0.8) * 0.08 * k);
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    },
  };
}

/** Carrot island: a giant carrot with a windmill of leaves turning in the wind. */
function carrotMill(c: Ctx): Built {
  const g = new THREE.Group();
  const R = 2.4, L = 10;
  const parts = [
    paint(cone(R, L, 9).rotateX(Math.PI).translate(0, L / 2 - 1, 0), '#f08a2a'),
    paint(cyl(R, R * 0.95, 0.5, 9).translate(0, L - 0.75, 0), '#e57a22'),
  ];
  for (const y of [1.6, 3.4, 5.2, 7.0]) {
    const r = (R * (y + 1)) / L + 0.06;
    parts.push(paint(cyl(r, r, 0.22, 9).translate(0, y, 0), '#cf6618'));
  }
  for (let k = 0; k < 5; k++) {
    parts.push(paint(cone(0.6, 3.4, 5).translate(0, 1.7, 0).rotateZ(0.45).rotateY((k / 5) * Math.PI * 2).translate(0, L - 0.6, 0), k % 2 ? '#4caf50' : '#3f9a3c'));
  }
  parts.push(paint(cyl(0.2, 0.2, 2.4, 6).rotateZ(Math.PI / 2).translate(R * 0.75, L - 0.9, 0), '#7a5034'));
  g.add(mesh(parts));
  const blades: G[] = [paint(ico(0.6, 0).translate(0, 0, 0), '#3c8f3f')];
  for (let k = 0; k < 4; k++) {
    blades.push(paint(cone(0.85, 5.4, 4).scale(1, 1, 0.28).translate(0, 3.1, 0).rotateX((k * Math.PI) / 2), k % 2 ? '#5dbb4a' : '#7cc45a'));
  }
  const rotor = mesh(blades);
  rotor.position.set(R * 0.75 + 1.2, L - 0.9, 0);
  g.add(rotor);
  g.rotation.y = yawOf(c.l.fwd) + c.rot; // the rotor faces the harbour
  return { obj: g, update(t) { rotor.rotation.x = t * 1.2; } };
}

/** One tall palm: bent trunk, drooping leaves, banana bunches under the crown. */
function palm(h: number, rnd: () => number): G[] {
  const parts: G[] = [];
  const segs = 7, lean = 1.2 + rnd() * 1.4;
  const bend = (s: number) => lean * s * s;
  for (let k = 0; k < segs; k++) {
    const s0 = k / segs, s1 = (k + 1) / segs;
    const r = 0.5 - 0.22 * s0, len = h / segs;
    const tilt = Math.atan2(bend(s1) - bend(s0), len);
    parts.push(paint(cyl(r - 0.03, r, len * 1.04, 6).rotateZ(-tilt).translate((bend(s0) + bend(s1)) / 2, (s0 + s1) / 2 * h, 0), k % 2 ? '#a87a4c' : '#93683f'));
  }
  const top = new THREE.Vector3(bend(1), h, 0);
  for (let k = 0; k < 8; k++) {
    parts.push(paint(cone(0.6, 4.6, 4).scale(1, 1, 0.3).rotateZ(-Math.PI / 2 - 0.42 - rnd() * 0.2).translate(2.1, -0.5, 0)
      .rotateY((k / 8) * Math.PI * 2 + rnd() * 0.3).translate(top.x, top.y, top.z), k % 2 ? '#4fae4a' : '#3f9a3c'));
  }
  for (let b = 0; b < 3; b++) {
    const a = (b / 3) * Math.PI * 2 + 0.4;
    const bx = top.x + Math.cos(a) * 0.65, bz = Math.sin(a) * 0.65;
    for (let j = 0; j < 6; j++) {
      parts.push(paint(cone(0.17, 1.0, 5).rotateZ(0.5).rotateY(j * 1.05).translate(bx, h - 1.1 - (j % 3) * 0.35, bz), j % 2 ? '#f6d23c' : '#f0c22a'));
    }
  }
  return parts;
}
/** Banana island: four extra-tall palms with banana bunches, gently swaying. */
function bananaPalms(c: Ctx): Built {
  const g = new THREE.Group();
  const rnd = mulberry(c.is.seed);
  const spots = [[0, 0, 15], [3.4, 1.6, 12.5], [-2.6, 2.6, 13.5], [1.2, -3.2, 11]];
  const trees = spots.map(([dx, dz, h]) => {
    const m = mesh(palm(h, rnd));
    const x = c.x + dx, z = c.z + dz;
    m.position.set(dx, c.ground(x, z) - c.y - 0.2, dz);
    m.rotation.y = rnd() * Math.PI * 2;
    g.add(m);
    return m;
  });
  return {
    obj: g,
    update(t) { trees.forEach((m, i) => { m.rotation.z = Math.sin(t * 0.9 + i * 1.7) * 0.025; m.rotation.x = Math.cos(t * 0.7 + i) * 0.015; }); },
  };
}

/** Bamboo island: a grove of very tall bamboo, swaying in three groups. */
function bambooGrove(c: Ctx): Built {
  const g = new THREE.Group();
  const rnd = mulberry(c.is.seed + 5);
  const groups: G[][] = [[], [], []];
  const count = c.low ? 11 : 16, sides = c.low ? 5 : 6;
  for (let k = 0; k < count; k++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 3.6;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const y0 = c.ground(c.x + x, c.z + z) - c.y - 0.3;
    const h = 10 + rnd() * 7, seg = 1.7, parts = groups[k % 3];
    const green = rnd() < 0.5 ? '#86b84a' : '#9cc65a';
    for (let y = 0; y < h; y += seg) {
      parts.push(paint(cyl(0.19, 0.22, seg, sides).translate(x, y0 + y + seg / 2, z), green));
      parts.push(paint(cyl(0.26, 0.26, 0.14, sides).translate(x, y0 + y + seg, z), '#5f8f34'));
      if (y > h * 0.45) {
        const la = rnd() * Math.PI * 2;
        parts.push(paint(cone(0.32, 2.2, 3).scale(1, 1, 0.35).rotateZ(-Math.PI / 2 - 0.5).translate(1.0, 0, 0).rotateY(la).translate(x, y0 + y + seg, z), '#6fae3f'));
      }
    }
  }
  const meshes = groups.map((parts) => { const m = mesh(parts); g.add(m); return m; });
  return {
    obj: g,
    update(t) { meshes.forEach((m, i) => { m.rotation.z = Math.sin(t * 0.8 + i * 2.1) * 0.02; m.rotation.x = Math.sin(t * 0.6 + i) * 0.015; }); },
  };
}

/** Turtle beach: a big friendly turtle-shaped rock with a hexagon shell, and basalt hexagons on the spit. */
function turtleRock(c: Ctx): Built {
  const g = new THREE.Group();
  const A = 7, B = 3.4, C = 5.5, lift = 0.4;
  const parts = [paint(ico(1, 1).scale(A, B, C).translate(0, lift, 0), '#7f9873')];
  const up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), n = new THREE.Vector3();
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
    const x = i * 2.6 + (j % 2 ? 1.3 : 0), z = j * 2.25;
    const e = (x / (A - 0.8)) ** 2 + (z / (C - 0.6)) ** 2;
    if (e > 1) continue;
    const y = lift + B * Math.sqrt(1 - (x / A) ** 2 - (z / C) ** 2);
    q.setFromUnitVectors(up, n.set(x / (A * A), (y - lift) / (B * B), z / (C * C)).normalize());
    parts.push(paint(cyl(1.1, 1.2, 0.5, 6).applyQuaternion(q).translate(x, y - 0.05, z), (i + j) % 2 ? '#5d7a55' : '#a3b48a'));
  }
  parts.push(
    paint(ico(1, 1).scale(2.3, 1.8, 2.0).translate(A + 0.9, 1.5, 0), '#8fa77f'),
    paint(ico(0.34, 1).translate(A + 2.6, 2.2, 0.8), '#2a2a2a'), paint(ico(0.34, 1).translate(A + 2.6, 2.2, -0.8), '#2a2a2a'),
    paint(ico(0.12, 0).translate(A + 2.9, 2.35, 0.75), '#ffffff'), paint(ico(0.12, 0).translate(A + 2.9, 2.35, -0.85), '#ffffff'),
    paint(cone(0.6, 1.8, 5).rotateZ(Math.PI / 2).translate(-A - 0.6, 0.6, 0), '#8fa77f'),
  );
  for (const s of [-1, 1]) {
    parts.push(paint(ico(1, 0).scale(2.8, 0.45, 1.2).rotateY(s * 0.55).translate(3.6, 0.5, s * (C - 0.2)), '#8fa77f'));
    parts.push(paint(ico(1, 0).scale(1.9, 0.4, 1.0).rotateY(-s * 0.5).translate(-4.3, 0.4, s * (C - 1.0)), '#8fa77f'));
  }
  const turtle = mesh(parts);
  // face the player's camera (south) and the harbour
  const dir = { x: c.l.fwd.x, z: c.l.fwd.z + 1.2 };
  turtle.rotation.y = yawOf(dir) + c.rot;
  turtle.position.y = -0.6;
  g.add(turtle);
  // hexagon basalt columns at the tip of the sand spit
  const spit = c.is.lobes?.find((l) => !l.cut && (l.h ?? 1) < 0.5);
  if (spit) {
    const cols: G[] = [];
    const sx = c.is.x + spit.x - c.x, sz = c.is.z + spit.z - c.z;
    const rnd = mulberry(c.is.seed);
    for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) {
      const x = sx + i * 1.75 + (j % 2 ? 0.87 : 0), z = sz + j * 1.5;
      const gy = c.ground(c.x + x, c.z + z);
      if (gy < -0.6) continue;
      const h = 0.9 + rnd() * 1.6 + (2 - Math.abs(i)) * 0.4;
      cols.push(paint(cyl(0.85, 0.9, h + 1, 6).translate(x, gy - c.y + h / 2 - 0.5, z), rnd() < 0.5 ? '#6d6473' : '#857d72'));
      cols.push(paint(cyl(0.8, 0.85, 0.12, 6).translate(x, gy - c.y + h, z), '#a39a8c'));
    }
    if (cols.length) g.add(mesh(cols));
  }
  return { obj: g };
}

/** Fishing village: a smoking smokehouse on the shore and houses on stilts in the water. */
function smokehouse(c: Ctx): Built {
  const g = new THREE.Group();
  const yaw = yawOf(c.l.fwd);
  const house = mesh([
    paint(box(3.8, 5.2, 3.6).translate(0, 2.4, 0), '#8a5a3a'),
    paint(box(4.0, 0.3, 3.8).translate(0, 2.6, 0), '#6e452b'),
    paint(roof(4.6, 2.2, 4.2).translate(0, 4.9, 0), '#c8553d'),
    paint(box(1.0, 5.0, 1.0).translate(0.9, 6.6, 0.8), '#9b9387'),
    paint(box(1.3, 0.35, 1.3).translate(0.9, 9.2, 0.8), '#857d72'),
    paint(box(0.12, 1.9, 1.2).translate(1.92, 0.95, 0), '#4a2f1f'),
    // fish drying rack
    paint(box(0.18, 2.2, 0.18).translate(3.4, 1.1, -1.6), '#7a5034'), paint(box(0.18, 2.2, 0.18).translate(3.4, 1.1, 1.6), '#7a5034'),
    paint(box(0.12, 0.12, 3.4).translate(3.4, 2.1, 0), '#7a5034'),
    ...[-1.1, -0.35, 0.4, 1.15].map((z) => paint(cone(0.22, 0.9, 4).rotateX(Math.PI).translate(3.4, 1.6, z), '#f08a4a')),
  ]);
  house.rotation.y = yaw + c.rot;
  g.add(house);
  const top = new THREE.Vector3(0.9, 9.4, 0.8).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw + c.rot).add(new THREE.Vector3(c.x, c.y, c.z));
  const puffs = smoke(c.low ? 5 : 7, top, 9, 1.3);
  // stilt houses (world coordinates, under the root group)
  const parts: G[] = [];
  stiltHouses(c.is, c.l, c.ground).forEach((s, k) => {
    const H = STILT_HOUSE, deck = 1.4;
    const local = (gg: G) => gg.rotateY(yaw).translate(s.x, 0, s.z);
    for (const [px, pz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) parts.push(local(paint(cyl(0.16, 0.18, 4.4, 5).translate(px * (H / 2 + 0.1), deck - 2.2, pz * (H / 2 + 0.1)), '#6e452b')));
    parts.push(local(paint(box(H + 0.9, 0.28, H + 0.9).translate(0, deck, 0), '#a87a4c')));
    parts.push(local(paint(box(H - 0.4, 2.4, H - 0.6).translate(0, deck + 1.3, 0), k % 2 ? '#f2c94c' : '#5b8fd6')));
    parts.push(local(paint(roof(H + 0.4, 1.5, H).rotateY(Math.PI / 2).translate(0, deck + 2.5, 0), '#c8553d')));
    parts.push(local(paint(box(0.12, 1.1, 0.8).translate(H / 2 - 0.15, deck + 1.0, 0), '#4a2f1f')));
    // gangway from the shore to the deck
    const dx = s.x - s.base.x, dz = s.z - s.base.z, len = Math.hypot(dx, dz) - H / 2;
    const by = Math.max(0.5, c.ground(s.base.x, s.base.z));
    const plank = paint(box(len, 0.16, 1.1), '#a87a4c')
      .rotateZ(Math.atan2(deck - by, len))
      .translate(len / 2, (by + deck) / 2, 0)
      .rotateY(Math.atan2(-dz, dx))
      .translate(s.base.x, 0, s.base.z);
    parts.push(plank);
  });
  const root = new THREE.Group();
  if (parts.length) root.add(mesh(parts));
  root.add(puffs.obj);
  g.userData.world = root; // added beside the landmark, in world coordinates
  return { obj: g, update: puffs.update };
}

/** Volcano: a glowing crater and a lava stream running down the side away from the harbour. */
function volcano(c: Ctx): Built {
  const g = new THREE.Group();
  const lava = new THREE.MeshStandardMaterial({ color: '#ff5a10', emissive: '#ff3c00', emissiveIntensity: 0.9, flatShading: true, roughness: 0.6 });
  // the slope facing south (towards the usual camera) and away from the pier
  const a0 = Math.atan2(-c.l.fwd.z + 0.6, -c.l.fwd.x);
  const left: THREE.Vector3[] = [], right: THREE.Vector3[] = [];
  for (let d = 2.2; d < 22; d += 0.8) {
    const a = a0 + Math.sin(d * 0.45) * 0.18;
    const px = c.x + Math.cos(a) * d, pz = c.z + Math.sin(a) * d;
    const gy = c.ground(px, pz);
    if (gy < 0.6) break;
    const w = 0.5 + 0.7 * Math.max(0, 1 - d / 18);
    const nx = -Math.sin(a) * w, nz = Math.cos(a) * w;
    const y = Math.max(gy, c.ground(px + nx, pz + nz), c.ground(px - nx, pz - nz)) + 0.12 - c.y;
    left.push(new THREE.Vector3(px + nx - c.x, y, pz + nz - c.z));
    right.push(new THREE.Vector3(px - nx - c.x, y, pz - nz - c.z));
  }
  const pts: number[] = [];
  for (let i = 0; i + 1 < left.length; i++) {
    const [a, b, d, e] = [left[i], right[i], left[i + 1], right[i + 1]];
    pts.push(a.x, a.y, a.z, d.x, d.y, d.z, b.x, b.y, b.z, b.x, b.y, b.z, d.x, d.y, d.z, e.x, e.y, e.z);
  }
  const stream = new THREE.BufferGeometry();
  stream.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  stream.computeVertexNormals();
  g.add(new THREE.Mesh(stream, lava));
  const crater = new THREE.Mesh(new THREE.CircleGeometry(2.6, 10).rotateX(-Math.PI / 2), lava);
  crater.position.y = 0.3;
  g.add(crater);
  return { obj: g, update(t) { lava.emissiveIntensity = 0.85 + Math.sin(t * 2.2) * 0.25; } };
}

/** Island city: a clock tower on the hill and a port crane on the harbour front. */
function clockTower(c: Ctx): Built {
  const g = new THREE.Group();
  const parts = [
    paint(box(4.2, 1.2, 4.2).translate(0, 0.3, 0), '#b9a88a'),
    paint(box(3.2, 11, 3.2).translate(0, 5.9, 0), '#efe0c0'),
    paint(box(3.5, 0.4, 3.5).translate(0, 7.4, 0), '#c8553d'),
    paint(box(3.6, 0.5, 3.6).translate(0, 11.4, 0), '#c8553d'),
    paint(cone(2.8, 4.2, 4).rotateY(Math.PI / 4).translate(0, 13.75, 0), '#c8553d'),
    paint(cyl(0.07, 0.07, 1.6, 4).translate(0, 16.4, 0), '#3d4a66'),
    paint(ico(0.3, 1).translate(0, 17.2, 0), '#f2c53d'),
  ];
  for (let k = 0; k < 4; k++) {
    const face = (gg: G) => gg.translate(1.65, 9.3, 0).rotateY((k * Math.PI) / 2);
    parts.push(face(paint(cyl(1.3, 1.3, 0.12, 14).rotateZ(Math.PI / 2), '#3d4a66')));
    parts.push(face(paint(cyl(1.12, 1.12, 0.12, 14).rotateZ(Math.PI / 2).translate(0.06, 0, 0), '#fffaf0')));
    parts.push(face(paint(box(0.08, 0.8, 0.14).translate(0.14, 0.38, 0).rotateX(0.55), '#2a2a2a')));
    parts.push(face(paint(box(0.08, 0.6, 0.14).translate(0.14, 0.28, 0).rotateX(-2.1), '#2a2a2a')));
    for (const y of [2.4, 4.8]) parts.push(face(paint(box(0.1, 1.1, 0.8).translate(0, y - 9.3, 0), '#5b8fd6')));
  }
  const tower = mesh(parts);
  tower.position.y = -0.3;
  g.add(tower);

  // crane on the shore, left of the pier, its jib slowly swinging over the water
  const { l } = c;
  let spot: V2 = l.shore;
  for (let back = 0; back < 10; back += 0.5) {
    spot = { x: l.shore.x - l.right.x * 12 - l.fwd.x * back, z: l.shore.z - l.right.z * 12 - l.fwd.z * back };
    if (c.ground(spot.x, spot.z) > 0.5) break;
  }
  const crane = new THREE.Group();
  const yellow = '#f2b632', grey = '#7d7f86';
  crane.add(mesh([
    paint(box(3, 0.6, 3).translate(0, 0.3, 0), grey),
    paint(box(1.0, 11, 1.0).translate(0, 6, 0), yellow),
    ...[2.5, 5, 7.5, 10].map((y) => paint(box(1.2, 0.18, 1.2).translate(0, y, 0), '#d99a1e')),
  ]));
  const jib = mesh([
    paint(box(2.2, 1.6, 1.7).translate(0, 0, 0), yellow),
    paint(box(0.8, 0.9, 0.12).translate(0.6, 0.2, 0.86), '#9ec7e8'),
    paint(box(10, 0.55, 0.7).translate(5.6, 1.0, 0), yellow),
    paint(box(3.6, 0.5, 0.7).translate(-1.9, 1.0, 0), yellow),
    paint(box(1.3, 1.3, 1.3).translate(-3.2, 0.2, 0), grey),
    paint(box(0.4, 2.4, 0.4).translate(0, 2.2, 0), yellow),
    paint(box(0.06, 4.2, 0.06).translate(8.6, -1.2, 0), '#333333'),
    paint(box(0.7, 0.7, 0.7).translate(8.6, -3.5, 0), '#d84a3a'),
  ]);
  jib.position.y = 12;
  crane.add(jib);
  crane.position.set(spot.x - c.x, c.ground(spot.x, spot.z) - c.y - 0.1, spot.z - c.z);
  g.add(crane);
  const out = { x: l.fwd.x - l.right.x * 0.8, z: l.fwd.z - l.right.z * 0.8 };
  const jibYaw = yawOf(out);
  return { obj: g, update(t) { jib.rotation.y = jibYaw + Math.sin(t * 0.25) * 0.5; } };
}

/** Penguin bay: a big snow-block igloo with a tunnel door, a flag and a few ice blocks. */
function igloo(c: Ctx): Built {
  const g = new THREE.Group();
  const snow = '#f4f8fb', shade = '#d3e4ee', ice = '#bfe3f2';
  const parts: G[] = [
    paint(new THREE.SphereGeometry(5.2, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.9, 1).translate(0, 0, 0), snow),
    paint(cyl(5.3, 5.5, 0.5, 12).translate(0, 0.1, 0), shade),
    paint(cyl(1.7, 1.9, 3.4, 8).rotateZ(Math.PI / 2).translate(5.3, 1.7, 0), snow),
    paint(box(0.3, 2.2, 1.9).translate(7.0, 1.2, 0), '#2d4666'),
    paint(cyl(0.08, 0.08, 4.4, 5).translate(0, 5.3, 0), '#7c5a3a'),
    paint(box(1.7, 0.9, 0.06).translate(0.9, 6.9, 0), '#e2483a'),
  ];
  for (let k = 0; k < 3; k++) parts.push(paint(box(0.3, 0.3, 5.5).translate(0, 1 + k * 1.3, 0).rotateY(0.5 + k), shade).translate(0, 0, 0));
  const blocks = [[-6.5, 2.5, 1.6], [-8, -1, 1.1], [-5.2, -4.5, 1.9]];
  for (const [x, z, s] of blocks) parts.push(paint(box(s, s * 0.9, s * 0.8).rotateY(x).translate(x, s * 0.4, z), ice));
  const m = mesh(parts);
  m.rotation.y = yawOf({ x: c.l.fwd.x, z: c.l.fwd.z + 0.4 }) + c.rot;
  m.position.y = -0.2;
  g.add(m);
  return { obj: g };
}

/** Polar island: a tall cluster of pale-blue ice spires, slightly leaning, glinting at the tips. */
function iceberg(c: Ctx): Built {
  const g = new THREE.Group();
  const parts: G[] = [];
  const spires: [number, number, number, number, number][] = [
    [0, 0, 3.3, 15, 0.0], [4.2, 1.5, 2.4, 9.5, -0.18], [-4, 2.2, 2.6, 11, 0.2], [2, -3.8, 2.0, 7.5, 0.12], [-2.2, -3.4, 1.8, 6, -0.1],
  ];
  for (const [x, z, r, h, lean] of spires) {
    parts.push(paint(cone(r, h, 5).rotateZ(lean).translate(x, h / 2 - 0.5, z), '#cfeaf5'));
    parts.push(paint(cone(r * 0.55, h * 0.55, 5).rotateZ(lean).rotateY(0.6).translate(x + 0.4, h * 0.29, z + 0.3), '#eaf7fc'));
  }
  parts.push(paint(ico(1, 0).scale(7.5, 1.4, 6).translate(0, 0, 0), '#e9f4fa'));
  const m = mesh(parts);
  m.rotation.y = c.rot;
  g.add(m);
  return { obj: g };
}

const BUILD: Partial<Record<LandmarkKind, (c: Ctx) => Built>> = {
  flag, carrot_mill: carrotMill, banana_palms: bananaPalms, bamboo_grove: bambooGrove,
  turtle_rock: turtleRock, smokehouse, volcano, clock_tower: clockTower, igloo, iceberg,
  // lighthouse: the tower from seaLandmarks.ts stands on the island centre
};

/** A few rocks along the shores in shallow water, away from harbours (one instanced mesh). */
function shoreRocks(islands: IslandDef[], layouts: PortLayout[], ground: HeightFn, low: boolean): THREE.InstancedMesh {
  const rnd = mulberry(99);
  const mats: THREE.Matrix4[] = [];
  const o = new THREE.Object3D();
  for (const is of islands) {
    const ext = islandExtent(is), n = Math.round(ext * (low ? 0.3 : 0.45));
    for (let k = 0; k < n; k++) {
      const a = rnd() * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
      let r = 0;
      while (r < ext * 1.6 && ground(is.x + dx * r, is.z + dz * r) > -0.25) r += 0.5;
      r += 0.3 + rnd() * 1.4;
      const x = is.x + dx * r, z = is.z + dz * r;
      const s = 0.5 + rnd() * 0.9, spin = rnd() * 6.28;
      if (ground(x, z) < -1.6) continue;
      const harbour = layouts.some((l) => {
        const px = x - l.shore.x, pz = z - l.shore.z;
        const out = px * l.fwd.x + pz * l.fwd.z, side = px * l.right.x + pz * l.right.z;
        return Math.hypot(px, pz) < 14 || (out > -3 && Math.abs(side) < 18);
      });
      if (harbour) continue;
      o.position.set(x, -0.2, z); o.rotation.set(rnd(), spin, rnd() * 0.5); o.scale.set(s * 1.2, s * 0.8, s);
      o.updateMatrix();
      mats.push(o.matrix.clone());
    }
  }
  const geo = ico(1, 0);
  const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: '#9a9284', flatShading: true, roughness: 1 }), mats.length);
  mats.forEach((m, i) => im.setMatrixAt(i, m));
  im.castShadow = true; im.receiveShadow = true;
  im.name = 'shore-rocks';
  return im;
}

/** Builds every island landmark and the shore rocks. `low`: the cheap quality path (fewer parts). */
export function createLandmarks(islands: IslandDef[], layouts: PortLayout[], ground: HeightFn, low = false): Landmarks {
  const group = new THREE.Group();
  group.name = 'landmarks';
  const updates: ((t: number) => void)[] = [];
  for (const is of islands) {
    const lm = is.landmark, l = layouts.find((p) => p.island === is.id);
    const build = lm && BUILD[lm.kind];
    if (!lm || !l || !build) continue;
    const x = is.x + lm.x, z = is.z + lm.z;
    const ctx: Ctx = { is, l, x, y: ground(x, z), z, ground, low, rot: lm.rot ?? 0 };
    const built = build(ctx);
    built.obj.name = `landmark:${is.id}`;
    built.obj.position.set(x, ctx.y, z);
    group.add(built.obj);
    if (built.obj.userData.world) group.add(built.obj.userData.world as THREE.Object3D);
    if (built.update) updates.push(built.update);
  }
  group.add(shoreRocks(islands, layouts, ground, low));
  return { group, update: (t) => { for (const u of updates) u(t); } };
}
