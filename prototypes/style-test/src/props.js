import * as THREE from 'three';
import { terrainHeight, ISLANDS } from './world.js';
import { mulberry } from './noise.js';

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, ...o });
const shadow = (o) => { o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; };
const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const cyl = (rt, rb, h, m, s = 8) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, s), m);

function glowMat(color, night, dayColor) {
  return night
    ? new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 3.2, flatShading: true })
    : mat(dayColor ?? '#3d5a7a', { roughness: 0.3 });
}

function gableRoof(w, d, h, m) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 - 0.15, 0); s.lineTo(0, h); s.lineTo(w / 2 + 0.15, 0); s.lineTo(-w / 2 - 0.15, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: d + 0.3, bevelEnabled: false });
  g.translate(0, 0, -(d + 0.3) / 2);
  return new THREE.Mesh(g, m);
}

export function buildHouse({ w = 2.2, d = 2.0, h = 1.6, wall = '#f4c95d', roof = '#c5523f', night, stilts = 0 }) {
  const g = new THREE.Group();
  const wallM = mat(wall), roofM = mat(roof), wood = mat('#8a5a35'), trim = mat('#fff6e8');
  if (stilts > 0) {
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const p = cyl(0.09, 0.11, stilts + 0.3, wood, 6); p.position.set(sx * (w / 2 - 0.15), -stilts / 2, sz * (d / 2 - 0.15)); g.add(p);
    }
    const deck = box(w + 0.6, 0.12, d + 0.6, wood); deck.position.y = 0.02; g.add(deck);
  }
  const body = box(w, h, d, wallM); body.position.y = h / 2 + 0.06; g.add(body);
  const r = gableRoof(w, d, h * 0.6, roofM); r.position.y = h + 0.06; g.add(r);
  const ch = box(0.3, 0.6, 0.3, mat('#9b8f86')); ch.position.set(w * 0.25, h + 0.6, -d * 0.2); g.add(ch);
  const win = glowMat('#ffc66b', night);
  for (const sx of [-0.45, 0.45]) {
    const fw = box(0.5, 0.5, 0.06, trim); fw.position.set(sx * w * 0.6, h * 0.62, d / 2 + 0.02); g.add(fw);
    const wi = box(0.38, 0.38, 0.08, win); wi.position.set(sx * w * 0.6, h * 0.62, d / 2 + 0.03); g.add(wi);
  }
  const door = box(0.5, 0.85, 0.08, mat('#6b4428')); door.position.set(0, 0.48, d / 2 + 0.03); g.add(door);
  return shadow(g);
}

export function buildLantern(night) {
  const g = new THREE.Group();
  const post = cyl(0.06, 0.08, 1.6, mat('#5d4030'), 6); post.position.y = 0.8; g.add(post);
  const cage = box(0.28, 0.34, 0.28, mat('#2e3440')); cage.position.y = 1.72; g.add(cage);
  const glass = box(0.2, 0.26, 0.3, glowMat('#ffbf5e', night, '#ffe7b0')); glass.position.y = 1.72; g.add(glass);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.2, 4), mat('#2e3440')); cap.position.y = 1.98; cap.rotation.y = Math.PI / 4; g.add(cap);
  return shadow(g);
}

export function buildPort(night, boatHint) {
  const is = ISLANDS[0];
  const group = new THREE.Group();
  const lights = [];
  const dir = new THREE.Vector2(boatHint.x - is.x, boatHint.z - is.z).normalize();
  let tShore = 0;
  for (let t = 0; t < is.r * 2; t += 0.25) {
    if (terrainHeight(is.x + dir.x * t, is.z + dir.y * t) < -0.15) { tShore = t; break; }
  }
  const shore = new THREE.Vector3(is.x + dir.x * tShore, 0, is.z + dir.y * tShore);
  const fwd = new THREE.Vector3(dir.x, 0, dir.y), side = new THREE.Vector3(-dir.y, 0, dir.x);
  const len = 13, start = shore.clone().addScaledVector(fwd, -3);
  const wood = mat('#a0714a'), woodD = mat('#7a5233'), post = mat('#5d4030');
  const pier = new THREE.Group();
  for (let i = 0; i < len / 0.5; i++) {
    const pl = box(0.46, 0.12, 2.4, i % 3 === 0 ? woodD : wood);
    pl.position.set(i * 0.5, 0.9, (i % 2) * 0.03); pl.rotation.y = (i % 4 - 1.5) * 0.01; pier.add(pl);
  }
  for (let i = 0; i <= len; i += 2.2) for (const s of [-1.15, 1.15]) {
    const p = cyl(0.12, 0.14, 3.2, post, 6); p.position.set(i, -0.6, s); pier.add(p);
  }
  const tee = box(1.8, 0.12, 6, wood); tee.position.set(len + 0.4, 0.9, 0); pier.add(tee);
  for (const s of [-2.8, 2.8]) { const p = cyl(0.12, 0.14, 3.2, post, 6); p.position.set(len + 0.4, -0.6, s); pier.add(p); }
  const lanternSpots = [[len * 0.45, -1.1], [len + 0.9, -2.7], [len + 0.9, 2.7]];
  for (const [lx, lz] of lanternSpots) { const l = buildLantern(night); l.position.set(lx, 0.95, lz); pier.add(l); }
  const barrelM = mat('#9c6b3e'), bandM = mat('#4a4a4a');
  for (const [bx, bz] of [[len - 1, 0.7], [len - 1.6, 0.8], [len - 1.3, 0.1]]) {
    const b = cyl(0.3, 0.3, 0.7, barrelM, 8); b.position.set(bx, 1.32, bz); pier.add(b);
    const band = cyl(0.31, 0.31, 0.08, bandM, 8); band.position.set(bx, 1.45, bz); pier.add(band);
  }
  const crateM = mat('#c99a5c');
  const cr = box(0.6, 0.6, 0.6, crateM); cr.position.set(len - 0.4, 1.26, -0.6); pier.add(cr);
  const cr2 = box(0.45, 0.45, 0.45, mat('#e0673f')); cr2.position.set(len - 0.4, 1.78, -0.6); cr2.rotation.y = 0.4; pier.add(cr2);
  const net = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.12, 5, 10), mat('#d84a3a')); net.position.set(len * 0.6, 1.1, 1.0); net.rotation.x = Math.PI / 2; pier.add(net);
  pier.position.copy(start);
  pier.rotation.y = Math.atan2(-fwd.z, fwd.x);
  group.add(shadow(pier));
  const pierEnd = start.clone().addScaledVector(fwd, len + 0.4);
  for (const [lx, lz] of lanternSpots) {
    const wp = start.clone().addScaledVector(fwd, lx).addScaledVector(side, -lz);
    lights.push(new THREE.Vector3(wp.x, wp.z, 1.0));
    if (night) { const pl = new THREE.PointLight('#ffb35c', 10, 12, 1.6); pl.position.set(wp.x, 2.6, wp.z); group.add(pl); }
  }

  const houses = [
    { off: [-2, 5.2], w: 2.4, wall: '#f4c95d', roof: '#c5523f' },
    { off: [-4.5, 9], w: 2.0, wall: '#7fb7d6', roof: '#e9eef2' },
    { off: [-2.5, -5.4], w: 3.2, d: 2.6, h: 2.0, wall: '#b8483a', roof: '#5b6b7a' },
    { off: [-7, -2], w: 2.2, wall: '#f6efe3', roof: '#3f7fa3' },
    { off: [-8.5, 5.5], w: 1.8, wall: '#e98d5a', roof: '#7a4a3a' },
    { off: [-10.5, -6.5], w: 2.0, wall: '#9fcf8a', roof: '#c5523f' },
  ];
  for (const h of houses) {
    const p = shore.clone().addScaledVector(fwd, h.off[0]).addScaledVector(side, h.off[1]);
    const ty = terrainHeight(p.x, p.z);
    const stilts = ty < 0.8 ? 0.9 - ty : 0;
    const house = buildHouse({ w: h.w, d: h.d ?? 2.0, h: h.h ?? 1.6, wall: h.wall, roof: h.roof, night, stilts });
    house.position.set(p.x, Math.max(ty, 0.9) - (stilts ? 0 : 0.05), p.z);
    house.rotation.y = Math.atan2(-fwd.z, fwd.x) - Math.PI / 2 + (Math.random() - 0.5) * 0.05;
    group.add(house);
    if (night) lights.push(new THREE.Vector3(p.x + fwd.x * 1.2, p.z + fwd.z * 1.2, 0.6));
  }
  return { group, lights, pierEnd, fwd, side, shore };
}

export function buildLighthouse(night) {
  const is = ISLANDS[1];
  const g = new THREE.Group();
  const white = mat('#f5f1ea'), red = mat('#d6493b');
  for (let i = 0; i < 5; i++) {
    const r0 = 1.0 - i * 0.1, r1 = 1.0 - (i + 1) * 0.1;
    const s = cyl(r1, r0, 1.3, i % 2 ? red : white, 10); s.position.y = 0.65 + i * 1.3; g.add(s);
  }
  const top = 6.5;
  const gal = cyl(0.85, 0.85, 0.15, mat('#3b3f4a'), 10); gal.position.y = top + 0.05; g.add(gal);
  const lamp = cyl(0.42, 0.42, 0.8, glowMat('#fff0a8', night, '#cfe8ff'), 10); lamp.position.y = top + 0.55; g.add(lamp);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.7, 10), red); cap.position.y = top + 1.3; g.add(cap);
  const hut = buildHouse({ w: 1.6, d: 1.4, h: 1.1, wall: '#f5f1ea', roof: '#d6493b', night });
  hut.position.set(1.6, 0, 0.6); g.add(hut);
  shadow(g);
  if (night) {
    const pl = new THREE.PointLight('#fff0a8', 25, 25, 1.5); pl.position.y = top + 0.6; g.add(pl);
  }
  const y = terrainHeight(is.x, is.z);
  g.position.set(is.x, y - 0.1, is.z);
  return { group: g, light: new THREE.Vector3(is.x, is.z, 1.4) };
}

export function buildBoat(night) {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(-2.0, -0.85); s.lineTo(0.8, -0.85); s.quadraticCurveTo(2.0, -0.6, 2.5, 0);
  s.quadraticCurveTo(2.0, 0.6, 0.8, 0.85); s.lineTo(-2.0, 0.85); s.quadraticCurveTo(-2.2, 0, -2.0, -0.85);
  const hullG = new THREE.ExtrudeGeometry(s, { depth: 1.0, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 1, curveSegments: 6 });
  hullG.rotateX(-Math.PI / 2);
  const hp = hullG.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    const y = hp.getY(i);
    if (y < 0.5) { const k = 0.62 + y * 0.5; hp.setX(i, hp.getX(i) * (0.92 + 0.08 * k)); hp.setZ(i, hp.getZ(i) * k); }
  }
  hullG.computeVertexNormals();
  const hull = new THREE.Mesh(hullG, mat('#d9573b'));
  hull.position.y = -0.55; g.add(hull);
  const rimG = new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: false, curveSegments: 6 }); rimG.rotateX(-Math.PI / 2);
  const rim = new THREE.Mesh(rimG, mat('#fff6e8')); rim.position.y = 0.42; rim.scale.set(1.02, 1, 1.03); g.add(rim);
  const deckG = new THREE.ShapeGeometry(s, 6); deckG.rotateX(-Math.PI / 2);
  const deck = new THREE.Mesh(deckG, mat('#c79a62')); deck.position.y = 0.38; deck.scale.set(0.96, 1, 0.9); g.add(deck);
  const cabin = box(1.3, 1.1, 1.2, mat('#f3ead8')); cabin.position.set(0.1, 0.95, 0); g.add(cabin);
  const roofM = mat('#2f7fa8');
  const roof = box(1.6, 0.14, 1.45, roofM); roof.position.set(0.1, 1.57, 0); g.add(roof);
  const winM = glowMat('#ffd27a', night, '#5d86a8');
  for (const z of [-0.61, 0.61]) { const w = box(0.5, 0.36, 0.05, winM); w.position.set(0.25, 1.05, z); g.add(w); }
  const fw = box(0.05, 0.36, 0.8, winM); fw.position.set(0.76, 1.05, 0); g.add(fw);
  const mast = cyl(0.05, 0.06, 1.6, mat('#7a5233'), 6); mast.position.set(0.1, 2.35, 0); g.add(mast);
  const flagS = new THREE.Shape(); flagS.moveTo(0, 0); flagS.lineTo(-0.7, 0.18); flagS.lineTo(0, 0.36);
  const flag = new THREE.Mesh(new THREE.ShapeGeometry(flagS), mat('#ffb12e', { side: THREE.DoubleSide })); flag.position.set(0.08, 2.75, 0); g.add(flag);
  const lantern = box(0.2, 0.26, 0.2, glowMat('#ffbf5e', night, '#ffe7b0')); lantern.position.set(0.8, 1.78, 0); g.add(lantern);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.08, 6, 12), mat('#ffffff')); ring.position.set(-0.3, 0.95, 0.66); g.add(ring);
  for (let i = 0; i < 4; i++) {
    const seg = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.085, 6, 3, Math.PI / 4), mat('#e2483a'));
    seg.position.copy(ring.position); seg.rotation.z = i * Math.PI / 2; g.add(seg);
  }
  for (const [x, z] of [[1.3, 0.78], [-1.0, 0.86], [1.3, -0.78], [-1.0, -0.86]]) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.08, 6, 10), mat('#3a3d45'));
    t.position.set(x, 0.15, z); g.add(t);
  }
  const crate = box(0.45, 0.4, 0.45, mat('#e0673f')); crate.position.set(-1.3, 0.6, -0.35); crate.rotation.y = 0.3; g.add(crate);
  const crate2 = box(0.35, 0.3, 0.35, mat('#4aa3d8')); crate2.position.set(-1.25, 0.58, 0.3); g.add(crate2);
  const cap = buildCaptain(); cap.position.set(-0.8, 0.4, 0.05); cap.rotation.y = -0.3; g.add(cap);
  if (night) { const pl = new THREE.PointLight('#ffbf5e', 8, 10, 1.6); pl.position.set(0.9, 2.0, 0); g.add(pl); }
  return shadow(g);
}

export function buildCaptain() {
  const g = new THREE.Group();
  const coat = mat('#ffc23d'), skin = mat('#f1c29a'), dark = mat('#23304d');
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.35, 3, 8), coat); body.position.y = 0.45; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 10, 8), skin); head.position.y = 1.02; g.add(head);
  const hat = cyl(0.25, 0.27, 0.18, mat('#ffffff'), 10); hat.position.y = 1.25; g.add(hat);
  const brim = cyl(0.3, 0.3, 0.04, dark, 10); brim.position.set(0.05, 1.17, 0); brim.scale.set(1.1, 1, 1); g.add(brim);
  const badge = box(0.06, 0.06, 0.02, mat('#ffc23d')); badge.position.set(0.23, 1.26, 0); badge.rotation.y = Math.PI / 2; g.add(badge);
  for (const z of [-0.09, 0.09]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), dark); e.position.set(0.24, 1.04, z); g.add(e); }
  for (const z of [-0.12, 0.12]) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), mat('#ff9e9e')); c.position.set(0.22, 0.96, z * 1.5); g.add(c); }
  const armM = coat;
  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.3, 2, 6), armM); armL.position.set(0.05, 0.6, 0.28); armL.rotation.x = -0.6; g.add(armL);
  const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.3, 2, 6), armM); armR.position.set(0.15, 0.78, -0.3); armR.rotation.x = 2.4; g.add(armR);
  return g;
}

export function buildSeal() {
  const g = new THREE.Group();
  const fur = mat('#e4ebf1'), dark = mat('#23304d');
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), fur); body.scale.set(1.6, 0.8, 1); body.position.set(-0.4, -0.15, 0); g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), fur); head.position.set(0.45, 0.35, 0); g.add(head);
  for (const z of [-0.15, 0.15]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), dark); e.position.set(0.8, 0.45, z); g.add(e);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.5 })); hl.position.set(0.86, 0.49, z + 0.02); g.add(hl);
    const ch = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), mat('#ffb3b3')); ch.position.set(0.78, 0.3, z * 1.7); g.add(ch);
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), dark); nose.position.set(0.87, 0.33, 0); g.add(nose);
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.08, 6, 14), mat('#ff8a3d')); scarf.position.set(0.35, 0.08, 0); scarf.rotation.y = Math.PI / 2; scarf.rotation.x = 0.3; g.add(scarf);
  for (const z of [-1, 1]) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 4), mat('#cdd8e2')); f.scale.set(1.4, 0.3, 0.7); f.position.set(0.1, -0.05, z * 0.5); f.rotation.y = z * 0.6; g.add(f);
  }
  return shadow(g);
}

export function buildBuoy(color) {
  const g = new THREE.Group();
  const b = cyl(0.22, 0.35, 0.7, mat(color), 8); b.position.y = 0.2; g.add(b);
  const band = cyl(0.27, 0.3, 0.16, mat('#ffffff'), 8); band.position.y = 0.3; g.add(band);
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 4), mat('#ffd34d')); top.position.y = 0.65; g.add(top);
  return shadow(g);
}

export function buildGulls() {
  const g = new THREE.Group();
  const m = mat('#ffffff', { side: THREE.DoubleSide });
  const rnd = mulberry(5);
  for (let i = 0; i < 5; i++) {
    const w = new THREE.Group();
    for (const s of [-1, 1]) {
      const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(s * 0.9, 0.25); sh.lineTo(s * 0.5, -0.05);
      const wing = new THREE.Mesh(new THREE.ShapeGeometry(sh), m); wing.rotation.x = -Math.PI / 2 + 0.3; w.add(wing);
    }
    w.position.set(-10 + rnd() * 40, 9 + rnd() * 5, -30 + rnd() * 30); w.rotation.y = rnd() * 6; w.castShadow = true;
    g.add(w);
  }
  return g;
}

export function buildFireflies() {
  const g = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color('#e8ff8a').multiplyScalar(2.5) });
  const rnd = mulberry(12);
  const is = ISLANDS[0];
  for (let i = 0; i < 40; i++) {
    const a = rnd() * 6.28, r = rnd() * is.r * 0.8;
    const x = is.x + Math.cos(a) * r, z = is.z + Math.sin(a) * r;
    const y = Math.max(terrainHeight(x, z), 0.5) + 0.8 + rnd() * 2.5;
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.03 + rnd() * 0.025, 6, 4), m); f.position.set(x, y, z); g.add(f);
  }
  return g;
}
