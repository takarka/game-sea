import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ISLANDS, RESIDENTS, ZONES, boat as boatDef, canSailInZone, island } from '../content';
import type { BoatId } from '../content/types';
import { PRESETS, type Preset } from './presets';
import { makeTerrain, buildIslandMesh, buildDepthTexture, buildFlora, type HeightFn } from './terrain';
import { layoutPort, withPads, flattenAt, dockFor, type PortLayout, type V2 } from './ports';
import { makeWaterMaterial, makeSkyMaterial } from './water';
import { waveHeight } from './waves';
import { stepBoat, steerTo, dockAssist, forward, sailingZoneAt, type BoatState, type Controls, type World } from './boat';
import { residentFigure, buoy, marker, emergencyOars } from './figures';
import { MOTOR_FUEL_CAPACITY, MOTOR_FUEL_METRES_PER_UNIT, ROWING_SPEED } from '../content/fuel';
import { loadActor, type Actor } from './characters';
import { CREW } from '../content/crew';
import { speedMultiplier } from '../content/workshop';
import { MissionView } from './missionView';
import { applyBoatPaint } from './paint';
import type { MissionRun } from './missions';
import { mulberry } from './noise';
import { createCurrentMarkers, createLighthouse, createVolcanoSteam } from './seaLandmarks';

/** World scale of characters (Дәулет is ~1.2 m in the model). */
const CREW_SCALE = 1.1;

export interface Quality { waterSize: number; waterSegments: number; shadowMap: number; post: boolean; dpr: number }
export const QUALITY: Record<'low' | 'high', Quality> = {
  low: { waterSize: 220, waterSegments: 150, shadowMap: 1024, post: false, dpr: 1.5 },
  high: { waterSize: 320, waterSegments: 260, shadowMap: 2048, post: true, dpr: 2 },
};

export interface GameCallbacks {
  onDock?: (island: string) => void;
  onLeave?: (island: string) => void;
  /** The boat picked up a floating item (litter, a lost ball…). */
  onCollect?: (item: string) => void;
  onFuelUsed?: (units: number) => void;
}

const loader = new GLTFLoader();
const gltfCache = new Map<string, Promise<THREE.Group>>();
export function loadModel(url: string): Promise<THREE.Group> {
  if (!gltfCache.has(url)) gltfCache.set(url, loader.loadAsync(url).then((g) => g.scene));
  return gltfCache.get(url)!.then((s) => s.clone(true));
}
function prepare(model: THREE.Object3D, night: boolean) {
  model.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = true; m.receiveShadow = true;
    const mat = m.material as THREE.MeshStandardMaterial;
    if (mat.name === 'lantern_glass') mat.emissiveIntensity = night ? 3 : 0.15;
    if (mat.name === 'window_glow') { mat.emissiveIntensity = night ? 2.5 : 0; if (!night) mat.color.set('#3d6f96'); }
  });
}

/**
 * The game world: builds the scene from content data and runs the simulation each frame.
 * React only mounts `root` and forwards input; no React re-render happens per frame.
 */
export class Game {
  readonly root = new THREE.Group();
  readonly P: Preset;
  readonly ground: HeightFn;
  readonly layouts: PortLayout[];
  readonly world: World;
  boatId: BoatId;
  boatColor: string | null = null;
  speedLevel = 0;
  boat: BoatState;
  destination: (V2 & { port?: string; departure?: V2 & { backing: boolean } }) | null = null;
  /** Camera distance multiplier (1 = default; smaller = closer). */
  camZoom = 1;
  keys = { up: false, down: false, left: false, right: false };
  docking: PortLayout | null = null;
  dockedAt: string | null = null;
  private dockCooldown = 0;
  private departingFrom: PortLayout | null = null;
  private boatObj = new THREE.Group();
  private boatModel: THREE.Object3D | null = null;
  private oars: THREE.Object3D[] = [];
  private fallbackOars: THREE.Group | null = null;
  private oarPhase = 0;
  private crew: { captain: Actor; helper: Actor } | null = null;
  private residents: { id: string; actor: Actor; island: string; phase: number }[] = [];
  readonly missionView: MissionView;
  private water: THREE.Mesh;
  private waterMat: THREE.ShaderMaterial;
  private sun: THREE.DirectionalLight;
  private marker = marker();
  private floaters: { obj: THREE.Object3D; x: number; z: number; size: number; sink: number; yaw: number }[] = [];
  private gulls = new THREE.Group();
  private camTarget = new THREE.Vector3();
  private camPos = new THREE.Vector3();
  private lean = 0;
  private wake = 0;
  private callbacks: GameCallbacks;
  private captainLevel = 1;
  private motorFuel = MOTOR_FUEL_CAPACITY;
  private motorTravel = 0;
  private lighthouse = createLighthouse();
  private volcano = createVolcanoSteam();
  private currentMarkers = ZONES.flatMap((zone) => zone.current ? [createCurrentMarkers(zone.current)] : []);

  constructor(boatId: BoatId, private q: Quality, callbacks: GameCallbacks = {}) {
    this.P = PRESETS.morning as Preset;
    this.callbacks = callbacks;
    const islands = ISLANDS;
    const raw = makeTerrain(islands);
    this.boatId = boatId;
    const def = boatDef(boatId);
    this.layouts = islands.filter((i) => i.port).map((i) => layoutPort(i, raw, def.beam));
    const pads = this.layouts.flatMap((l) => l.pads);
    this.ground = withPads(raw, pads);
    this.world = {
      ground: this.ground,
      obstacles: this.layouts.flatMap((l) => l.obstacles),
      sailingZones: ZONES.filter((zone) => canSailInZone(zone, boatId, this.captainLevel)),
    };

    const lighthouseIsland = island('lighthouse');
    this.lighthouse.tower.position.set(lighthouseIsland.x, this.ground(lighthouseIsland.x, lighthouseIsland.z) - 0.15, lighthouseIsland.z);
    const volcanoIsland = island('volcanic_island');
    this.volcano.group.position.set(volcanoIsland.x, this.ground(volcanoIsland.x, volcanoIsland.z) + 0.5, volcanoIsland.z);
    this.root.add(this.lighthouse.tower, this.volcano.group, ...this.currentMarkers.map(({ group }) => group));

    // land + trees
    for (const is of islands) this.root.add(buildIslandMesh(is, raw, (x, z, y) => flattenAt(x, z, y, pads)));
    const avoid = [
      ...pads.map((p) => ({ x: p.x, z: p.z, r: p.r + 1.5 })),
      ...this.layouts.map((l) => ({ x: l.shore.x, z: l.shore.z, r: 6 })),
      { x: volcanoIsland.x, z: volcanoIsland.z, r: volcanoIsland.radius * 0.56 },
    ];
    this.root.add(buildFlora(islands, this.ground, avoid));

    // sky, water, light
    const P = this.P;
    const sky = new THREE.Mesh(new THREE.SphereGeometry(450, 32, 16), makeSkyMaterial(P));
    sky.frustumCulled = false; sky.renderOrder = -1; this.root.add(sky);
    const depth = buildDepthTexture(ZONES, this.ground);
    this.waterMat = makeWaterMaterial(depth, P);
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(q.waterSize, q.waterSize, q.waterSegments, q.waterSegments).rotateX(-Math.PI / 2), this.waterMat);
    this.water.frustumCulled = false;
    this.root.add(this.water);
    this.root.add(new THREE.HemisphereLight(P.hemiSky, P.hemiGround, P.hemiIntensity));
    this.sun = new THREE.DirectionalLight(P.sunColor, P.sunIntensity);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(q.shadowMap, q.shadowMap);
    Object.assign(this.sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 200 });
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.04;
    this.root.add(this.sun, this.sun.target);
    const sunDir = new THREE.Vector3(0.55, 0.5, 0.65).normalize();
    this.sun.userData.dir = sunDir;
    this.waterMat.uniforms.uSunDir.value.copy(sunDir);
    (sky.material as THREE.ShaderMaterial).uniforms.uSunDir.value.copy(sunDir);

    // boat
    const home = this.layouts[0];
    // the game starts moored at the home port (GDD §14: "Morning in Port Start")
    this.boat = { x: home.dock.x, z: home.dock.z, yaw: home.dock.yaw, speed: 0, yawRate: 0 };
    this.dockedAt = home.island;
    this.moveDocks();
    this.boat = { ...this.boat, x: home.dock.x, z: home.dock.z };
    this.root.add(this.boatObj);
    this.marker.visible = false;
    this.root.add(this.marker);
    this.missionView = new MissionView(this.layouts, this.ground, import.meta.env.BASE_URL);
    this.missionView.onCollect = (item) => this.callbacks.onCollect?.(item);
    this.root.add(this.missionView.group);

    // buoys mark the way out of each port
    for (const l of this.layouts) {
      for (const s of [-1, 1]) {
        const b = buoy(s < 0 ? '#e2483a' : '#ffffff');
        const x = l.pierEnd.x + l.fwd.x * 9 + l.right.x * s * 5, z = l.pierEnd.z + l.fwd.z * 9 + l.right.z * s * 5;
        this.root.add(b);
        this.floaters.push({ obj: b, x, z, size: 0.3, sink: 0.1, yaw: s });
      }
    }
    this.buildGulls();
  }

  /** Loads GLB models (boat, port pieces). Placeholders stay until the models arrive. */
  async load(): Promise<void> {
    const base = import.meta.env.BASE_URL;
    const [captain, helper] = await Promise.all([loadActor(base + CREW.captain), loadActor(base + CREW.helper)]);
    this.crew = { captain, helper };
    await Promise.all([this.setBoat(this.boatId), ...this.layouts.map((l) => this.buildPort(l, base))]);
  }

  /** Each boat moors differently: wide and long boats need a different spot beside the pier. */
  private moveDocks() {
    const def = boatDef(this.boatId);
    for (const l of this.layouts) l.dock = dockFor(l, def);
  }

  get boatDef() {
    return this.effectiveBoatDef();
  }

  private effectiveBoatDef() {
    const def = boatDef(this.boatId);
    if (this.motorOnOars) return { ...def, maxSpeed: ROWING_SPEED, accel: 1.8 };
    const mult = speedMultiplier(this.speedLevel);
    return mult === 1 ? def : { ...def, maxSpeed: def.maxSpeed * mult, accel: def.accel * mult };
  }

  get motorOnOars() { return this.boatId === 'motorboat' && this.motorFuel === 0; }

  setMotorFuel(fuel: number) {
    if (fuel > this.motorFuel) this.motorTravel = 0;
    this.motorFuel = fuel;
    if (this.fallbackOars) this.fallbackOars.visible = this.motorOnOars;
  }

  setBoatColor(hex: string | null) {
    this.boatColor = hex;
    if (this.boatModel) applyBoatPaint(this.boatModel, hex);
  }

  setSpeedLevel(level: number) {
    this.speedLevel = level;
  }

  setCaptainLevel(level: number) {
    this.captainLevel = level;
    this.world.sailingZones = ZONES.filter((zone) => canSailInZone(zone, this.boatId, level));
  }

  setLighthouseLit(lit: boolean) {
    this.lighthouse.setLit(lit);
  }

  returnHome() {
    const home = this.layouts[0];
    this.destination = null;
    this.marker.visible = false;
    this.keys = { up: false, down: false, left: false, right: false };
    this.docking = null;
    this.departingFrom = null;
    this.dockCooldown = 0;
    this.boat = { x: home.dock.x, z: home.dock.z, yaw: home.dock.yaw, speed: 0, yawRate: 0 };
    this.dockedAt = home.island;
    this.callbacks.onDock?.(home.island);
  }

  /** Workshop: put another boat into the water at the pier where the boat stands. */
  async swapBoat(id: BoatId) {
    await this.setBoat(id);
    const l = this.layouts.find((x) => x.island === this.dockedAt);
    if (l) this.boat = { x: l.dock.x, z: l.dock.z, yaw: l.dock.yaw, speed: 0, yawRate: 0 };
  }

  async setBoat(id: BoatId) {
    const def = boatDef(id);
    const model = await loadModel(import.meta.env.BASE_URL + def.model);
    prepare(model, false);
    if (this.boatModel) this.boatObj.remove(this.boatModel);
    const holder = new THREE.Group();
    model.scale.setScalar(def.scale);
    holder.add(model);
    // crew: world height ~1.3 m for Дәулет; sitting puts the hips just above the seat
    const local = CREW_SCALE / def.scale;
    const seat = (a: Actor, s: [number, number, number, number]) => {
      const lift = def.crewStands ? 0 : (a.hipsY - 0.05) * local;
      a.root.userData.skipPaint = true;
      a.root.position.set(s[0], s[1] - lift, s[2]);
      a.root.rotation.y = s[3];
      a.root.scale.setScalar(local);
      a.pose(def.crewStands ? 'Idle' : 'Sit', def.crewStands ? undefined : 'Idle', 0);
      model.add(a.root);
    };
    if (this.crew) { seat(this.crew.captain, def.captainSeat); seat(this.crew.helper, def.helperSeat); }
    this.fallbackOars = id === 'motorboat' ? emergencyOars() : null;
    if (this.fallbackOars) model.add(this.fallbackOars);
    this.oars = [];
    model.traverse((o) => { if (/^Oar_/.test(o.name)) { o.userData.base = o.rotation.clone(); this.oars.push(o); } });
    this.missionView.attach(model, def);
    applyBoatPaint(model, this.boatColor);
    this.boatModel = holder;
    this.boatObj.add(holder);
    this.boatId = id;
    if (this.fallbackOars) this.fallbackOars.visible = this.motorOnOars;
    this.setCaptainLevel(this.captainLevel);
    this.moveDocks();
    this.waterMat.uniforms.uHull.value.set(def.length / 2, def.beam / 2);
  }

  private async buildPort(l: PortLayout, base: string) {
    const isl = island(l.island);
    const group = new THREE.Group();
    group.name = `port:${l.island}`;
    await Promise.all(l.pieces.map(async (p) => {
      const m = await loadModel(`${base}models/port/${p.piece}.glb`);
      prepare(m, false);
      m.position.set(p.x, p.y, p.z);
      m.rotation.y = p.yaw;
      group.add(m);
    }));
    // islanders wait on the pier end
    const locals = RESIDENTS.filter((r) => r.home === isl.id);
    await Promise.all(locals.map(async (r, k) => {
      const along = (k - (locals.length - 1) / 2) * 1.1;
      let f: THREE.Object3D;
      if (r.model) {
        const a = await loadActor(base + r.model);
        a.root.scale.setScalar(CREW_SCALE);
        a.pose('Idle', undefined, 0);
        this.residents.push({ id: r.id, actor: a, island: isl.id, phase: k * 2.3 });
        f = a.root;
      } else {
        f = residentFigure(r);
        f.scale.setScalar(0.85);
        f.userData.bob = k * 1.7;
        f.name = `resident:${r.id}`; // placeholders hop; real models are animated
      }
      f.position.set(l.pierEnd.x + l.right.x * along - l.fwd.x * 1.0, 1.0, l.pierEnd.z + l.right.z * along - l.fwd.z * 1.0);
      f.rotation.y = Math.atan2(-l.fwd.z, l.fwd.x); // face the sea
      group.add(f);
    }));
    this.root.add(group);
  }

  /** Gulls: a plump body, head with an orange beak, two-part wings with dark tips and a tail.
   *  They glide in wide circles far from the camera and flap only now and then. */
  private buildGulls() {
    const white = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, side: THREE.DoubleSide, flatShading: true });
    const grey = new THREE.MeshStandardMaterial({ color: '#8d99a8', roughness: 0.9, side: THREE.DoubleSide, flatShading: true });
    const dark = new THREE.MeshStandardMaterial({ color: '#33414f', roughness: 0.9, side: THREE.DoubleSide, flatShading: true });
    const orange = new THREE.MeshStandardMaterial({ color: '#ffa726', roughness: 0.6 });
    const black = new THREE.MeshBasicMaterial({ color: '#1b1b1b' });
    const rnd = mulberry(5);
    const ball = (r: number, sx: number, sy: number, sz: number, mat: THREE.Material) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), mat); m.scale.set(sx, sy, sz); return m;
    };
    // wing outline in the XY plane: x = along the body, y = out along the span
    const poly = (pts: number[][], sign: number) => {
      const sh = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? sh.lineTo(x, -sign * y) : sh.moveTo(x, -sign * y)));
      const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), white); m.rotation.x = -Math.PI / 2; return m;
    };
    for (let i = 0; i < 6; i++) {
      const w = new THREE.Group(); w.rotation.order = 'YXZ';
      const body = ball(0.5, 1.5, 0.75, 0.7, white); w.add(body);
      const head = ball(0.26, 1, 1, 1, white); head.position.set(0.82, 0.18, 0); w.add(head);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.34, 8), orange); beak.rotation.z = -Math.PI / 2; beak.position.set(1.18, 0.14, 0); w.add(beak);
      for (const z of [-0.11, 0.11]) { const eye = ball(0.04, 1, 1, 1, black); eye.position.set(0.98, 0.26, z); w.add(eye); }
      const tail = poly([[0, -0.25], [-0.75, -0.14], [-0.75, 0.14], [0, 0.25]].map(([x, y]) => [x, y]), 1);
      tail.position.set(-0.6, 0.05, 0); w.add(tail);
      const wings: THREE.Group[] = [];
      for (const sgn of [1, -1]) {
        const pivot = new THREE.Group(); pivot.position.set(0.1, 0.18, sgn * 0.3);
        pivot.add(poly([[0.35, 0], [0.2, 1.0], [0.0, 1.9], [-0.22, 1.0], [-0.4, 0]], sgn));
        const tip = poly([[0.17, 1.2], [0.0, 1.9], [-0.15, 1.2]], sgn); tip.material = dark; tip.position.y = 0.006; pivot.add(tip);
        const mid = poly([[0.32, 0.3], [0.2, 1.0], [-0.22, 1.0], [-0.36, 0.3]], sgn); mid.material = grey; mid.position.y = 0.004; pivot.add(mid);
        w.add(pivot); wings.push(pivot);
      }
      w.scale.setScalar(0.85);
      w.userData = { wings, r: 24 + rnd() * 16, h: 11 + rnd() * 6, sp: 0.07 + rnd() * 0.08, ph: rnd() * 6.28, flap: rnd() * 6.28 };
      this.gulls.add(w);
    }
    this.root.add(this.gulls);
  }

  /**
   * Tap / click: on the sea — sail there; on an island or a pier — sail to that island's port.
   * A 4-year-old taps on the house they want to visit, not on the water next to it.
   */
  setDestination(x: number, z: number) {
    if (this.ground(x, z) > -0.4 || this.layouts.some((l) => Math.hypot(l.pierEnd.x - x, l.pierEnd.z - z) < 6)) {
      const near = this.layouts
        .map((l) => ({ l, d: Math.min(Math.hypot(l.pierEnd.x - x, l.pierEnd.z - z), Math.hypot(l.shore.x - x, l.shore.z - z) + 4) }))
        .sort((a, b) => a.d - b.d)[0];
      const isl = ISLANDS.find((i) => near && i.id === near.l.island);
      if (near && isl && Math.hypot(isl.x - x, isl.z - z) < isl.radius * 1.6) {
        this.sailToPort(near.l.island);
      }
      return;
    }
    this.aimAt(x, z);
  }

  sailToPort(id: string) {
    const layout = this.layouts.find((port) => port.island === id);
    if (!layout || this.dockedAt === id || !this.canDockAt(id)) return;
    const from = this.layouts.find((port) => port.island === this.dockedAt);
    const departure = from && this.departurePoint(from, Math.max(14, this.boatDef.length + 6));
    this.aimAt(layout.dock.x + layout.fwd.x * 2, layout.dock.z + layout.fwd.z * 2, id, departure);
  }

  leavePort() {
    const from = this.layouts.find((port) => port.island === this.dockedAt);
    if (!from) return;
    const departure = this.departurePoint(from, Math.max(22, this.boatDef.length * 2 + 6));
    this.aimAt(departure.x, departure.z, undefined, departure);
  }

  private departurePoint(from: PortLayout, distance: number) {
    const heading = forward(this.boat.yaw);
    return {
      x: from.dock.x + from.fwd.x * distance,
      z: from.dock.z + from.fwd.z * distance,
      backing: heading.x * from.fwd.x + heading.z * from.fwd.z < 0,
    };
  }

  private canDockAt(id: string) {
    return this.world.sailingZones.some((zone) => zone.id === island(id).zone);
  }

  private aimAt(x: number, z: number, port?: string, departure?: V2 & { backing: boolean }) {
    const area = sailingZoneAt(x, z, this.world.sailingZones);
    if (Math.hypot(x - area.center[0], z - area.center[1]) > area.radius) return;
    this.destination = { x, z, port, departure };
    this.marker.position.set(x, 0.15, z);
    this.marker.visible = true;
  }

  /** Show the state of the active mission (call after loading and whenever it changes). */
  syncMission(run: MissionRun | null) {
    this.missionView.sync(run, this.dockedAt);
    const aboard = new Set(run?.aboard ?? []);
    for (const r of this.residents) r.actor.root.visible = !aboard.has(r.id);
  }

  private controls(): Controls {
    const k = this.keys;
    if (k.up || k.down || k.left || k.right) {
      this.destination = null; this.marker.visible = false;
      return { throttle: (k.up ? 1 : 0) - (k.down ? 0.5 : 0), steer: (k.left ? 1 : 0) - (k.right ? 1 : 0) };
    }
    if (this.destination) {
      const def = this.effectiveBoatDef();
      const departure = this.destination.departure;
      if (departure) {
        // Clear the pier before turning toward the next port. Back out if the bow faces the island.
        const heading = departure.backing ? { ...this.boat, yaw: this.boat.yaw + Math.PI } : this.boat;
        const leg = steerTo(heading, departure.x, departure.z, def);
        if (leg.throttle > 0) return departure.backing ? { throttle: -leg.throttle, steer: -leg.steer } : leg;
        this.destination.departure = undefined;
      }
      const c = steerTo(this.boat, this.destination.x, this.destination.z, def);
      if (c.throttle === 0) { this.destination = null; this.marker.visible = false; }
      return c;
    }
    return { throttle: 0, steer: 0 };
  }

  get wantsToMove() {
    const k = this.keys;
    return !!this.destination || k.up || k.down || k.left || k.right;
  }

  update(dt: number, t: number, camera: THREE.PerspectiveCamera) {
    dt = Math.min(dt, 1 / 20);
    const def = this.effectiveBoatDef();
    const captureRadius = def.length * 1.4 + 3;
    this.dockCooldown = Math.max(0, this.dockCooldown - dt);

    // --- docking / undocking
    if (this.dockedAt && this.wantsToMove) {
      this.departingFrom = this.layouts.find((port) => port.island === this.dockedAt) ?? null;
      this.callbacks.onLeave?.(this.dockedAt);
      this.dockedAt = null; this.docking = null; this.dockCooldown = 4;
    }
    if (this.departingFrom && Math.hypot(this.departingFrom.dock.x - this.boat.x, this.departingFrom.dock.z - this.boat.z) >= captureRadius + def.length) {
      this.departingFrom = null;
    }
    if (!this.docking && !this.dockedAt && this.dockCooldown === 0) {
      const targetPort = this.destination?.port;
      for (const l of this.layouts) {
        if (targetPort && l.island !== targetPort) continue;
        if (l === this.departingFrom && targetPort !== l.island && this.wantsToMove) continue;
        const d = Math.hypot(l.dock.x - this.boat.x, l.dock.z - this.boat.z);
        if (d < captureRadius && this.canDockAt(l.island)) { this.docking = l; this.departingFrom = null; this.destination = null; this.marker.visible = false; break; }
      }
    }
    if (this.docking && !this.dockedAt) {
      if (this.wantsToMove) { this.docking = null; this.dockCooldown = 3; }
      else {
        const { s, moored } = dockAssist(this.boat, this.docking.dock, dt);
        this.boat = s;
        if (moored) { this.dockedAt = this.docking.island; this.callbacks.onDock?.(this.dockedAt); }
      }
    } else if (!this.dockedAt) {
      const previous = this.boat;
      const controls = this.controls();
      this.boat = stepBoat(previous, controls, def, dt, this.world);
      if (this.boatId === 'motorboat' && this.motorFuel > 0 && controls.throttle !== 0) {
        const distance = Math.hypot(this.boat.x - previous.x, this.boat.z - previous.z);
        this.motorTravel += Math.min(distance, Math.abs(this.boat.speed) * dt);
        if (this.motorTravel >= MOTOR_FUEL_METRES_PER_UNIT) {
          this.motorTravel -= MOTOR_FUEL_METRES_PER_UNIT;
          this.setMotorFuel(this.motorFuel - 1);
          this.callbacks.onFuelUsed?.(1);
        }
      }
    }

    // --- float on the waves (same Gerstner function as the shader)
    const b = this.boat, f = forward(b.yaw), side = { x: -f.z, z: f.x };
    const L = def.length * 0.42, W = def.beam * 0.4;
    const hF = waveHeight(b.x + f.x * L, b.z + f.z * L, t), hB = waveHeight(b.x - f.x * L, b.z - f.z * L, t);
    const hL = waveHeight(b.x + side.x * W, b.z + side.z * W, t), hR = waveHeight(b.x - side.x * W, b.z - side.z * W, t);
    const targetLean = -b.yawRate * b.speed * 0.05;
    this.lean += (targetLean - this.lean) * Math.min(1, dt * 3);
    const o = this.boatObj;
    o.position.set(b.x, (hF + hB + hL + hR) / 4 + 0.05, b.z);
    o.rotation.order = 'YXZ';
    o.rotation.set(Math.atan2(hR - hL, W * 2) * 0.8 + this.lean, b.yaw, Math.atan2(hF - hB, L * 2) * 0.8);

    // --- rowing and crew
    const moving = Math.abs(b.speed) > 0.2;
    this.oarPhase += dt * (moving ? 3.2 : 0.8);
    for (const oar of this.oars) {
      const base = oar.userData.base as THREE.Euler;
      const s = Math.sign(oar.position.z || 1);
      oar.rotation.set(base.x + Math.cos(this.oarPhase) * 0.08 * (moving ? 1 : 0.3), base.y + s * Math.sin(this.oarPhase) * (moving ? 0.45 : 0.08), base.z);
    }
    if (this.crew) {
      const { captain, helper } = this.crew;
      if (def.crewStands) {
        captain.pose('Idle');
        helper.pose(this.destination ? 'Wave' : 'Idle');
      } else {
        captain.pose('Sit', moving && (this.boatId === 'rowboat' || this.motorOnOars) ? 'Row' : 'Idle');
        captain.upperSpeed(moving ? 0.82 : 1);
        // Алем points where we sail; when moored he looks around through his binoculars
        helper.pose('Sit', this.destination ? 'Point' : this.dockedAt ? 'Wave' : (Math.floor(t / 6) % 3 === 2 ? 'Look' : 'Idle'));
      }
      captain.update(dt);
      helper.update(dt);
    }
    for (const r of this.residents) {
      // islanders wave when the boat is at their pier, sometimes jump for joy
      const here = this.dockedAt === r.island;
      const cycle = Math.floor((t + r.phase) / 4) % 3;
      r.actor.pose(here ? (cycle === 2 ? 'Cheer' : 'Wave') : (cycle === 1 ? 'Talk' : 'Idle'));
      r.actor.update(dt);
    }

    this.missionView.update(dt, t, b);
    this.lighthouse.update(t);
    this.volcano.update(t);
    for (const current of this.currentMarkers) current.update(t);

    // --- wake
    const wantWake = Math.min(1, Math.abs(b.speed) / def.maxSpeed * 1.3);
    this.wake += (wantWake - this.wake) * Math.min(1, dt * 2);
    const u = this.waterMat.uniforms;
    u.uTime.value = t;
    u.uBoatPos.value.set(b.x, b.z);
    u.uBoatDir.value.set(f.x, f.z);
    u.uWake.value = this.wake;

    // --- other floating things, islanders, gulls
    for (const fl of this.floaters) {
      fl.obj.position.set(fl.x, waveHeight(fl.x, fl.z, t) - fl.sink, fl.z);
      fl.obj.rotation.set(Math.sin(t * 1.3 + fl.yaw) * 0.12, fl.yaw, Math.cos(t * 1.1 + fl.yaw) * 0.12);
    }
    this.root.traverse((ob) => { if (ob.name.startsWith('resident:')) ob.position.y = 1.0 + Math.abs(Math.sin(t * 2 + ob.userData.bob)) * (this.dockedAt ? 0.18 : 0.04); });
    this.gulls.children.forEach((g, i) => {
      const d = g.userData; const a = t * d.sp + d.ph;
      g.position.set(b.x + Math.cos(a) * d.r, d.h + Math.sin(t * 0.5 + i) * 0.8, b.z + Math.sin(a) * d.r);
      g.rotation.y = -a - Math.PI / 2;      // beak points along the circle
      g.rotation.x = -0.28;                  // lean into the turn
      // mostly gliding with wings slightly raised; every few seconds a short burst of flapping
      const burst = Math.max(0, Math.sin(t * 0.45 + d.flap * 3));
      const f = 0.18 + Math.sin(t * 2.0 + d.flap) * 0.08 + Math.sin(t * 7 + d.flap) * 0.55 * burst * burst;
      (d.wings as THREE.Group[]).forEach((wg, k) => { wg.rotation.x = (k ? 1 : -1) * f; });
    });
    this.marker.scale.setScalar(1 + Math.sin(t * 4) * 0.12);

    // --- camera follows the boat from a fixed, kid-readable angle
    const zoom = Math.sqrt(def.length / 5.3) * this.camZoom;
    const look = new THREE.Vector3(b.x + f.x * b.speed * 0.8, 0.8, b.z + f.z * b.speed * 0.8);
    const offset = new THREE.Vector3(0, 12.5 * zoom, 20 * zoom);
    if (this.dockedAt === 'lighthouse') {
      look.lerp(this.lighthouse.tower.position, 0.58);
      look.y += 2.2;
      offset.set(-5, 15 * zoom, -24 * zoom);
    } else if (this.dockedAt === 'volcanic_island') {
      look.lerp(this.volcano.group.position, 0.69);
      look.y = 8;
      offset.set(-13, 19 * zoom, -34 * zoom);
    }
    const want = look.clone().add(offset);
    const k = 1 - Math.exp(-dt * 2.5);
    if (this.camPos.lengthSq() === 0) { this.camPos.copy(want); this.camTarget.copy(look); }
    this.camPos.lerp(want, k); this.camTarget.lerp(look, k);
    camera.position.copy(this.camPos);
    camera.lookAt(this.camTarget);

    // water follows the camera, snapped to its grid so the waves do not "swim"
    const cell = this.q.waterSize / this.q.waterSegments;
    this.water.position.set(Math.round(this.camTarget.x / cell) * cell, 0, Math.round(this.camTarget.z / cell) * cell);
    // sun shadow box follows the boat
    const sd = this.sun.userData.dir as THREE.Vector3;
    this.sun.target.position.set(b.x, 0, b.z);
    this.sun.position.set(b.x + sd.x * 80, sd.y * 80, b.z + sd.z * 80);
  }
}
