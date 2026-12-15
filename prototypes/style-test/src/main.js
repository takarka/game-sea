import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { PRESETS } from './presets.js';
import { buildTerrain, buildDepthTexture, buildTrees, buildRocks, ISLANDS } from './world.js';
import { buildWater, buildSky } from './water.js';
import { buildPort, buildLighthouse, buildBoat, buildCaptain, buildSeal, buildBuoy, buildGulls, buildFireflies } from './props.js';
import { waveHeight } from './waves.js';
import { mulberry } from './noise.js';

const q = new URLSearchParams(location.search);
const P = PRESETS[q.get('preset')] ?? PRESETS.morning;
const shot = q.get('shot') ?? 'wide';
const isStatic = q.has('static');
const W = +(q.get('w') ?? innerWidth), H = +(q.get('h') ?? innerHeight);
const pr = +(q.get('pr') ?? Math.min(devicePixelRatio, 2));
const T0 = +(q.get('t') ?? 12.4);

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(pr); renderer.setSize(W, H);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = P.exposure;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(P.fog, P.fogNear, P.fogFar);
const camera = new THREE.PerspectiveCamera(shot === 'close' ? 38 : 36, W / H, 0.3, 900);

// --- world
const port = buildPort(P.night, new THREE.Vector3(0, 0, 8));
const boatPos = port.pierEnd.clone().addScaledVector(port.fwd, 7.5).addScaledVector(port.side, 2.2);
const boatFwd = port.fwd.clone().negate().addScaledVector(port.side, -0.18).normalize();
const avoid = [{ x: port.shore.x, z: port.shore.z, r: 13 }, { x: ISLANDS[1].x, z: ISLANDS[1].z, r: 3.5 }];

scene.add(buildTerrain());
scene.add(buildTrees(avoid));
scene.add(buildRocks());
scene.add(port.group);
const lh = buildLighthouse(P.night); scene.add(lh.group);
const sky = buildSky(P); scene.add(sky);
const water = buildWater(buildDepthTexture(), P); scene.add(water);
const boatKind = q.get('boat') ?? 'fishing';
let boat;
let lanternLocal = new THREE.Vector3(0.9, 0, 0);
if (boatKind === 'rowboat') {
  // Model built in Blender (art/blender/boat_rowboat.py), exported as GLB.
  const gltf = await new GLTFLoader().loadAsync('./models/boat_rowboat.glb');
  const model = gltf.scene;
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true;
    if (o.material.name === 'lantern_glass') o.material.emissiveIntensity = P.night ? 3 : 0.15;
  });
  const cap = buildCaptain(); cap.position.set(0.06, 0.12, 0); cap.rotation.y = Math.PI; cap.scale.setScalar(0.85);
  model.add(cap);
  lanternLocal = new THREE.Vector3(-1.39, 0, 0);
  if (P.night) { const pl = new THREE.PointLight('#ffbf5e', 6, 8, 1.6); pl.position.set(-1.39, 1.1, 0); model.add(pl); }
  boat = new THREE.Group(); model.scale.setScalar(1.25); boat.add(model);
  lanternLocal.multiplyScalar(1.25);
} else boat = buildBoat(P.night);
scene.add(boat);
const seal = buildSeal(); scene.add(seal);
const gulls = buildGulls(); if (!P.night) scene.add(gulls);
if (P.night) scene.add(buildFireflies());

const buoys = [];
for (const [f, s, c] of [[13, -4, '#e2483a'], [17, 3, '#ffffff'], [9, 6, '#e2483a']]) {
  const b = buildBuoy(c); b.userData.p = port.pierEnd.clone().addScaledVector(port.fwd, f).addScaledVector(port.side, s);
  scene.add(b); buoys.push(b);
}
const floating = [];
{
  const rnd = mulberry(3);
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.5), new THREE.MeshStandardMaterial({ color: ['#c99a5c', '#e0673f', '#4aa3d8'][i], flatShading: true }));
    c.castShadow = true;
    c.userData.p = port.pierEnd.clone().addScaledVector(port.fwd, 2 + rnd() * 3).addScaledVector(port.side, -4 - rnd() * 2);
    scene.add(c); floating.push(c);
  }
}

// clouds
const cloudM = new THREE.MeshStandardMaterial({ color: P.night ? '#56689a' : '#ffffff', flatShading: true, roughness: 1, fog: false, emissive: P.night ? '#0b1430' : '#ffffff', emissiveIntensity: P.night ? 1 : 0.25 });
{
  const rnd = mulberry(21);
  for (let i = 0; i < 14; i++) {
    const g = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(4 + rnd() * 4, 0), cloudM);
      m.position.set(k * 5 - 8 + rnd() * 2, rnd() * 2, rnd() * 3); m.scale.y = 0.55; g.add(m);
    }
    const a = rnd() * Math.PI * 2, r = 230 + rnd() * 90;
    g.position.set(Math.cos(a) * r, 35 + rnd() * 45, Math.sin(a) * r); g.lookAt(0, g.position.y, 0);
    scene.add(g);
  }
}

// --- lights
const hemi = new THREE.HemisphereLight(P.hemiSky, P.hemiGround, P.hemiIntensity); scene.add(hemi);
const sun = new THREE.DirectionalLight(P.sunColor, P.sunIntensity);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 300 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);

// --- camera framing
const up = new THREE.Vector3(0, 1, 0);
let target;
if (shot === 'close') {
  target = boatPos.clone().addScaledVector(boatFwd, 1.5).add(new THREE.Vector3(0, 1.0, 0));
  camera.position.copy(boatPos).addScaledVector(port.fwd, 7.5).addScaledVector(port.side, 6.5).addScaledVector(up, 4.8);
} else {
  target = boatPos.clone().lerp(port.shore, 0.4);
  camera.position.copy(target).addScaledVector(port.fwd, 34).addScaledVector(port.side, 9).addScaledVector(up, 15);
  target.y += 4;
}
camera.lookAt(target);
const viewDir = target.clone().sub(camera.position).setY(0).normalize();
const az = THREE.MathUtils.degToRad(P.sunAz - 180);
const el = THREE.MathUtils.degToRad(P.sunEl);
const horiz = viewDir.clone().applyAxisAngle(up, az);
const sunDir = new THREE.Vector3(horiz.x * Math.cos(el), Math.sin(el), horiz.z * Math.cos(el)).normalize();
sun.position.copy(target).addScaledVector(sunDir, 120); sun.target.position.copy(target);
water.material.uniforms.uSunDir.value.copy(sunDir);
sky.material.uniforms.uSunDir.value.copy(sunDir);
water.material.uniforms.uBoatPos.value.set(boatPos.x, boatPos.z);
water.material.uniforms.uBoatDir.value.set(boatFwd.x, boatFwd.z);
const sealPos = boatPos.clone().addScaledVector(port.side, boatKind === 'rowboat' ? 3.6 : 2.6).addScaledVector(boatFwd, 1.6);
water.material.uniforms.uSealPos.value.set(sealPos.x, sealPos.z);
if (P.night) {
  const L = [...port.lights, lh.light];
  const bl = boatPos.clone().addScaledVector(boatFwd, lanternLocal.x);
  L.push(new THREE.Vector3(bl.x, bl.z, 1.2));
  L.slice(0, 12).forEach((v, i) => water.material.uniforms.uLights.value[i].copy(v));
  water.material.uniforms.uLightCount.value = Math.min(12, L.length);
}

// --- post
const rt = new THREE.WebGLRenderTarget(W * pr, H * pr, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt);
composer.setPixelRatio(pr); composer.setSize(W, H);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), P.bloom, 0.55, P.bloomThreshold));
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uSat: { value: P.saturation }, uCon: { value: P.contrast }, uTint: { value: new THREE.Color(P.tint) }, uVig: { value: P.vignette } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uSat, uCon, uVig; uniform vec3 uTint; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tDiffuse, vUv); float l = dot(c.rgb, vec3(0.2126,0.7152,0.0722));
      vec3 col = mix(vec3(l), c.rgb, uSat); col = max((col - 0.18) * uCon + 0.18, 0.0); col *= uTint;
      float v = smoothstep(0.95, 0.35, length(vUv - 0.5) * 1.2); col *= mix(1.0 - uVig, 1.0, v);
      gl_FragColor = vec4(col, c.a); }`,
});
composer.addPass(grade);
composer.addPass(new OutputPass());

// --- buoyancy: float objects on the same Gerstner waves as the shader
function floatOn(obj, p, t, yaw, size = 1, sink = 0) {
  const fwd = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const side = new THREE.Vector3(-fwd.z, 0, fwd.x);
  const hF = waveHeight(p.x + fwd.x * size, p.z + fwd.z * size, t), hB = waveHeight(p.x - fwd.x * size, p.z - fwd.z * size, t);
  const hL = waveHeight(p.x + side.x * size * 0.5, p.z + side.z * size * 0.5, t), hR = waveHeight(p.x - side.x * size * 0.5, p.z - side.z * size * 0.5, t);
  obj.position.set(p.x, (hF + hB + hL + hR) / 4 - sink, p.z);
  obj.rotation.set(0, 0, 0); obj.rotation.order = 'YXZ';
  obj.rotation.y = yaw;
  obj.rotation.z = Math.atan2(hF - hB, size * 2);
  obj.rotation.x = Math.atan2(hR - hL, size);
}
const boatYaw = Math.atan2(-boatFwd.z, boatFwd.x);
function update(t) {
  water.material.uniforms.uTime.value = t;
  floatOn(boat, boatPos, t, boatYaw, 2.0, -0.05);
  floatOn(seal, sealPos, t, boatYaw + Math.PI - 0.7, 0.6, 0.12);
  buoys.forEach((b, i) => floatOn(b, b.userData.p, t, i, 0.3, 0.1));
  floating.forEach((c, i) => floatOn(c, c.userData.p, t, i * 1.3, 0.3, -0.05));
  gulls.children.forEach((g, i) => { g.children.forEach((w, k) => { w.rotation.z = (k ? -1 : 1) * Math.sin(t * 4 + i) * 0.35; }); });
}

if (isStatic) {
  update(T0);
  composer.render(); composer.render();
  window.__ready = true;
} else {
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(target); controls.maxPolarAngle = 1.45; controls.update();
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => { update(T0 + clock.getElapsedTime()); controls.update(); composer.render(); });
  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
  });
  window.__ready = true;
}
