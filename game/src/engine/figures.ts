import * as THREE from 'three';
import type { ResidentDef } from '../content/types';

/**
 * Simple placeholder figures. They are swapped for the Tripo3D models (GLB) as soon as
 * those are in public/models/characters/ — see scene/Characters and ResidentDef.model.
 */
const mat = (color: string) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85 });
const sphere = (r: number, m: THREE.Material) => new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), m);
const cyl = (rt: number, rb: number, h: number, m: THREE.Material, s = 10) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, s), m);
const capsule = (r: number, l: number, m: THREE.Material) => new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 3, 8), m);
const shadow = <T extends THREE.Object3D>(o: T) => { o.traverse((m) => { if ((m as THREE.Mesh).isMesh) { m.castShadow = true; } }); return o; };

export function emergencyOars() {
  const pair = new THREE.Group();
  const wood = mat('#c28b56');
  const shaft = new THREE.BoxGeometry(0.06, 0.06, 1.45);
  const blade = new THREE.BoxGeometry(0.22, 0.09, 0.48);
  for (const side of [-1, 1]) {
    const oar = new THREE.Group();
    oar.name = side < 0 ? 'Oar_port' : 'Oar_starboard';
    oar.position.set(-0.62, 0.55, side * 0.32);
    const handle = new THREE.Mesh(shaft, wood);
    handle.position.z = side * 0.63;
    const paddle = new THREE.Mesh(blade, wood);
    paddle.position.z = side * 1.51;
    oar.add(handle, paddle);
    pair.add(oar);
  }
  return shadow(pair);
}

function face(g: THREE.Group, headY: number, r: number) {
  const dark = mat('#23304d'), cheek = mat('#ff9e9e');
  for (const z of [-0.33, 0.33]) { const e = sphere(r * 0.13, dark); e.position.set(r * 0.9, headY + r * 0.08, z * r); g.add(e); }
  for (const z of [-0.5, 0.5]) { const c = sphere(r * 0.17, cheek); c.position.set(r * 0.8, headY - r * 0.25, z * r); g.add(c); }
}

/** Дәулет: yellow raincoat, white-top navy captain cap. Faces +X. */
export function captain(): THREE.Group {
  const g = new THREE.Group();
  const coat = mat('#ffd84a'), skin = mat('#f6caa4'), navy = mat('#23304d');
  const body = capsule(0.24, 0.35, coat); body.position.y = 0.45; g.add(body);
  const head = sphere(0.3, skin); head.position.y = 1.05; g.add(head);
  const hair = sphere(0.31, mat('#2b2320')); hair.position.set(-0.04, 1.1, 0); hair.scale.set(1, 0.8, 1); g.add(hair);
  const cap = cyl(0.29, 0.31, 0.16, mat('#f4f1ea')); cap.position.y = 1.32; g.add(cap);
  const band = cyl(0.31, 0.31, 0.08, navy); band.position.y = 1.24; g.add(band);
  const brim = cyl(0.3, 0.3, 0.04, navy); brim.position.set(0.1, 1.2, 0); brim.scale.set(1.15, 1, 0.9); g.add(brim);
  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.07, 0.07), mat('#ffc23d')); badge.position.set(0.31, 1.26, 0); g.add(badge);
  face(g, 1.05, 0.3);
  for (const s of [-1, 1]) { const arm = capsule(0.08, 0.3, coat); arm.position.set(0.1, 0.62, s * 0.29); arm.rotation.x = s * 0.5; arm.name = s < 0 ? 'ArmL' : 'ArmR'; g.add(arm); }
  return shadow(g);
}

/** Алем: little brother, orange life vest, yellow hat, toy binoculars. Faces +X. */
export function helper(): THREE.Group {
  const g = new THREE.Group();
  const vest = mat('#ff8a2a'), shirt = mat('#f4f1ea'), skin = mat('#f6caa4');
  const body = capsule(0.2, 0.22, shirt); body.position.y = 0.35; g.add(body);
  const v = cyl(0.23, 0.25, 0.32, vest); v.position.y = 0.4; g.add(v);
  const head = sphere(0.28, skin); head.position.y = 0.86; g.add(head);
  const hat = sphere(0.3, mat('#ffe36a')); hat.position.y = 0.95; hat.scale.set(1, 0.65, 1); g.add(hat);
  const brim = cyl(0.36, 0.36, 0.03, mat('#2f6fb8')); brim.position.y = 0.92; g.add(brim);
  face(g, 0.84, 0.28);
  const bino = new THREE.Group();
  for (const z of [-0.06, 0.06]) { const t = cyl(0.04, 0.045, 0.12, mat('#2b2f3a'), 8); t.rotation.z = Math.PI / 2; t.position.set(0, 0, z); bino.add(t); }
  bino.position.set(0.26, 0.5, 0); g.add(bino);
  for (const s of [-1, 1]) { const arm = capsule(0.07, 0.22, shirt); arm.position.set(0.05, 0.48, s * 0.25); arm.rotation.x = s * 0.5; arm.name = s < 0 ? 'ArmL' : 'ArmR'; g.add(arm); }
  return shadow(g);
}

/** Islander placeholder by species. Faces +X. */
export function residentFigure(r: ResidentDef): THREE.Group {
  const g = new THREE.Group();
  const fur = mat(r.color);
  const body = capsule(0.25, 0.3, fur); body.position.y = 0.45; g.add(body);
  const head = sphere(0.3, fur); head.position.y = 1.0; g.add(head);
  face(g, 1.0, 0.3);
  if (r.species === 'rabbit') {
    for (const z of [-0.12, 0.12]) { const ear = capsule(0.07, 0.35, fur); ear.position.set(-0.03, 1.45, z); ear.rotation.x = z * 1.2; g.add(ear); }
    const dress = cyl(0.27, 0.36, 0.4, mat('#e0453c')); dress.position.y = 0.4; g.add(dress);
  } else if (r.species === 'monkey') {
    for (const z of [-0.3, 0.3]) { const ear = sphere(0.11, mat('#e6b78a')); ear.position.set(0, 1.05, z); g.add(ear); }
    const muzzle = sphere(0.17, mat('#e6b78a')); muzzle.position.set(0.2, 0.93, 0); g.add(muzzle);
    const tail = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.05, 6, 12, Math.PI * 1.5), fur); tail.position.set(-0.3, 0.45, 0); tail.rotation.y = Math.PI / 2; g.add(tail);
  } else if (r.species === 'panda') {
    const ink = mat('#293649');
    for (const z of [-1, 1]) {
      const ear = sphere(0.125, ink); ear.position.set(-0.04, 1.23, z * 0.22); g.add(ear);
      const patch = sphere(0.092, ink); patch.scale.set(0.4, 1.1, 0.85); patch.position.set(0.267, 1.02, z * 0.1); g.add(patch);
      const eye = sphere(0.019, mat('#fffaf0')); eye.position.set(0.302, 1.05, z * 0.1); g.add(eye);
      const arm = capsule(0.08, 0.24, ink); arm.position.set(0.02, 0.5, z * 0.234); arm.rotation.x = z * 0.34; g.add(arm);
    }
    const scarf = cyl(0.26, 0.21, 0.11, mat('#efaa6d')); scarf.position.y = 0.72; g.add(scarf);
  } else if (r.species === 'turtle') {
    const shell = sphere(0.34, mat('#507944')); shell.scale.set(0.7, 1, 0.98); shell.position.set(-0.23, 0.48, 0); g.add(shell);
    const belly = sphere(0.24, mat('#cbd777')); belly.scale.set(0.55, 1.1, 0.85); belly.position.set(0.15, 0.44, 0); g.add(belly);
    for (const z of [-1, 1]) {
      const flipper = capsule(0.08, 0.26, fur); flipper.position.set(0.035, 0.38, z * 0.24); flipper.rotation.x = z * 0.68; g.add(flipper);
    }
  } else if (r.species === 'raccoon') {
    const ink = mat('#4e5368');
    const cream = mat('#fff4da');
    for (const side of [-1, 1]) {
      const ear = sphere(0.109, fur); ear.position.set(-0.03, 1.22, side * 0.22); g.add(ear);
      const patch = sphere(0.095, ink); patch.scale.set(0.45, 0.8, 1.1); patch.position.set(0.25, 1.01, side * 0.11); g.add(patch);
      const eye = sphere(0.021, cream); eye.position.set(0.293, 1.045, side * 0.11); g.add(eye);
    }
    const muzzle = sphere(0.14, cream); muzzle.scale.set(0.62, 0.73, 1.18); muzzle.position.set(0.26, 0.92, 0); g.add(muzzle);
    const nose = sphere(0.044, ink); nose.position.set(0.34, 0.97, 0); g.add(nose);
    const cap = sphere(0.28, mat('#d57350')); cap.scale.set(1, 0.41, 0.91); cap.position.set(-0.06, 1.23, 0); g.add(cap);
  } else if (r.species === 'otter') {
    const cream = mat('#f3d4aa');
    const muzzle = sphere(0.18, cream); muzzle.scale.set(0.48, 0.68, 1.2); muzzle.position.set(0.26, 0.93, 0); g.add(muzzle);
    const nose = sphere(0.047, mat('#293649')); nose.position.set(0.35, 0.99, 0); g.add(nose);
    for (const side of [-1, 1]) {
      const ear = sphere(0.09, fur); ear.position.set(-0.04, 1.13, side * 0.25); g.add(ear);
    }
    const tail = capsule(0.08, 0.42, fur); tail.position.set(-0.3, 0.26, 0); tail.rotation.z = -1.1; g.add(tail);
    const cap = sphere(0.29, mat('#418e9c')); cap.scale.set(1, 0.42, 0.93); cap.position.set(-0.05, 1.2, 0); g.add(cap);
    const scarf = cyl(0.25, 0.21, 0.1, mat('#ffca6d')); scarf.position.y = 0.71; g.add(scarf);
  } else if (r.species === 'penguin') {
    const white = mat('#fbfbf6'), orange = mat('#ff9d3b');
    const belly = sphere(0.27, white); belly.scale.set(0.55, 1.25, 0.9); belly.position.set(0.1, 0.5, 0); g.add(belly);
    const mask = sphere(0.22, white); mask.scale.set(0.5, 0.9, 1.0); mask.position.set(0.17, 0.97, 0); g.add(mask);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 6).rotateZ(-Math.PI / 2), orange); beak.position.set(0.36, 0.95, 0); g.add(beak);
    for (const z of [-1, 1]) {
      const flipper = capsule(0.055, 0.28, fur); flipper.position.set(-0.02, 0.5, z * 0.3); flipper.rotation.x = z * 0.55; g.add(flipper);
      const foot = sphere(0.1, orange); foot.scale.set(1.5, 0.35, 1); foot.position.set(0.1, 0.03, z * 0.11); g.add(foot);
    }
    const scarf = cyl(0.25, 0.27, 0.1, mat('#e2483a')); scarf.position.y = 0.8; g.add(scarf);
  } else if (r.species === 'polar_bear') {
    const cream = mat('#e9dfcf'), ink = mat('#293649');
    for (const side of [-1, 1]) {
      const ear = sphere(0.1, fur); ear.position.set(-0.03, 1.24, side * 0.22); g.add(ear);
      const arm = capsule(0.085, 0.26, fur); arm.position.set(0.04, 0.5, side * 0.27); arm.rotation.x = side * 0.4; g.add(arm);
    }
    const muzzle = sphere(0.15, cream); muzzle.scale.set(0.7, 0.7, 1.05); muzzle.position.set(0.26, 0.93, 0); g.add(muzzle);
    const nose = sphere(0.05, ink); nose.position.set(0.37, 0.97, 0); g.add(nose);
    const scarf = cyl(0.27, 0.24, 0.11, mat(r.id === 'bobo' ? '#418e9c' : '#e2a23d')); scarf.position.y = 0.75; g.add(scarf);
    if (r.id === 'bobo') g.scale.setScalar(0.72);
  } else if (r.species === 'human') {
    const apron = cyl(0.27, 0.3, 0.5, mat('#3f5e9c')); apron.position.y = 0.45; g.add(apron);
    const beard = sphere(0.22, mat('#f2f2f2')); beard.position.set(0.18, 0.85, 0); g.add(beard);
    const taqiya = sphere(0.27, mat('#f7f2e6')); taqiya.position.y = 1.18; taqiya.scale.set(1, 0.5, 1); g.add(taqiya);
  }
  return shadow(g);
}

export function buoy(color: string): THREE.Group {
  const g = new THREE.Group();
  const b = cyl(0.22, 0.35, 0.7, mat(color), 8); b.position.y = 0.2; g.add(b);
  const band = cyl(0.27, 0.3, 0.16, mat('#ffffff'), 8); band.position.y = 0.3; g.add(band);
  const top = sphere(0.12, mat('#ffd34d')); top.position.y = 0.65; g.add(top);
  return shadow(g);
}

/** Destination marker on the water: a soft ring that pulses. */
export function marker(): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.RingGeometry(0.8, 1.05, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, depthWrite: false }),
  );
  m.renderOrder = 2;
  return m;
}
