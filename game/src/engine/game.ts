import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ISLANDS, RESIDENTS, ZONES, boat as boatDef, canSailInZone, island } from '../content';
import type { BoatId } from '../content/types';
import { PRESETS, mixPreset, mixValues, sunDirOf, type Preset, type TimeOfDay } from './presets';
import { SEASONS, type SeasonId, type SeasonLook } from '../content/seasons';
import { applySeasonLook } from './season';
import { SeasonFx } from './seasonFx';
import { makeTerrain, buildIslandMesh, buildDepthTexture, buildFlora, type HeightFn } from './terrain';
import { layoutPort, withPads, flattenAt, dockFor, dockView, type DockView, type PortLayout, type V2 } from './ports';
import { makeWaterMaterial, makeSkyMaterial } from './water';
import { waveHeight, setCalmSpots } from './waves';
import { WeatherFx } from './weatherFx';
import { stepBoat, steerTo, dockAssist, forward, sailingZoneAt, type BoatState, type Controls, type World } from './boat';
import { residentFigure, buoy, marker, emergencyOars } from './figures';
import { MOTOR_FUEL_CAPACITY, MOTOR_FUEL_METRES_PER_UNIT, ROWING_SPEED } from '../content/fuel';
import { loadActor, type Actor } from './characters';
import { CREW } from '../content/crew';
import { speedMultiplier } from '../content/workshop';
import { MissionView } from './missionView';
import { SeaPickups, type PickupKind } from './pickups';
import { applyBoatPaint } from './paint';
import type { MissionRun } from './missions';
import { mulberry } from './noise';
import { laneVia, seaPath } from './seaRoutes';
import { createCurrentMarkers, createLighthouse, createVolcanoSteam } from './seaLandmarks';
import { createLandmarks, type Landmarks } from './landmarks';
import { floeLayout, floeObstacles, makeFloe } from './iceFloes';

/** Port places the UI can open, and the Blender pieces that stand for them. */
export type PortPlace = 'workshop' | 'shop' | 'board' | 'pier';
const PORT_PLACE_PIECES: Partial<Record<string, PortPlace>> = { workshop: 'workshop', shop: 'shop', task_board: 'board' };
export interface PortAnchor { place: PortPlace; x: number; y: number; z: number }

/** World scale of characters (Дәулет is ~1.2 m in the model). */
const CREW_SCALE = 1.1;
/** Open-water routes into and across the Ice North (floes stay clear of them). */
const ICE_LANES = [
  [{ x: -45, z: -51 }, { x: -28, z: -70 }, { x: -40, z: -130 }, { x: -50, z: -190 }],
  [{ x: -50, z: -190 }, { x: 10, z: -195 }, { x: 50, z: -262 }],
];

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
  /** Stage 7: the boat sailed through a floating shell or a bottle. */
  onPickup?: (kind: PickupKind) => void;
}

const loader = new GLTFLoader();
const gltfCache = new Map<string, Promise<THREE.Group>>();
export function loadModel(url: string): Promise<THREE.Group> {
  if (!gltfCache.has(url)) gltfCache.set(url, loader.loadAsync(url).then((g) => g.scene));
  return gltfCache.get(url)!.then((s) => s.clone(true));
}
/** Lantern and window glass: shared by every clone, so one list lets the whole world light up at night. */
const glowMats = new Set<THREE.MeshStandardMaterial>();
let glowDark = 0;
const WINDOW_DAY = new THREE.Color('#3d6f96');
const tmpColor = new THREE.Color();
function applyGlow(mat: THREE.MeshStandardMaterial, dark: number) {
  if (mat.name === 'lantern_glass') mat.emissiveIntensity = 0.15 + 2.85 * dark;
  else {
    mat.emissiveIntensity = 2.5 * dark;
    const lit = (mat.userData.litColor ??= mat.color.clone()) as THREE.Color;
    mat.color.copy(tmpColor.copy(WINDOW_DAY).lerp(lit, dark));
  }
}
/** 0 = day, 1 = night: lights the lanterns and windows. */
function setNightGlow(dark: number) {
  if (Math.abs(dark - glowDark) < 0.002) return;
  glowDark = dark;
  glowMats.forEach((m) => applyGlow(m, dark));
}
function prepare(model: THREE.Object3D) {
  model.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = true; m.receiveShadow = true;
    const mat = m.material as THREE.MeshStandardMaterial;
    if (mat.name === 'lantern_glass' || mat.name === 'window_glow') { glowMats.add(mat); applyGlow(mat, glowDark); }
  });
}

/**
 * The game world: builds the scene from content data and runs the simulation each frame.
 * React only mounts `root` and forwards input; no React re-render happens per frame.
 */
export class Game {
  readonly root = new THREE.Group();
  /** Current look of the sky (a blend while the time of day changes). */
  P: Preset;
  private skyFrom: Preset;
  private skyTo: Preset;
  private skyK = 1;
  readonly ground: HeightFn;
  readonly layouts: PortLayout[];
  readonly world: World;
  boatId: BoatId;
  boatColor: string | null = null;
  speedLevel = 0;
  boat: BoatState;
  /** Where the boat sails. `via`: lane waypoints (outside other ports) on a long port-to-port trip. */
  destination: (V2 & { port?: string; departure?: V2 & { backing: boolean }; via?: V2[] }) | null = null;
  /** Camera distance multiplier (1 = default; smaller = closer). */
  camZoom = 1;
  /** Stage 7: a passenger asked to sail gently; the boat keeps a slow pace. */
  gentle = false;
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
  /** Placeholder islanders (no model) that hop on the pier; collected once when the ports are built. */
  private bobbers: THREE.Object3D[] = [];
  readonly missionView: MissionView;
  readonly pickups: SeaPickups;
  private water: THREE.Mesh;
  private waterMat: THREE.ShaderMaterial;
  private sun: THREE.DirectionalLight;
  private marker = marker();
  private floaters: { obj: THREE.Object3D; x: number; z: number; size: number; sink: number; yaw: number }[] = [];
  private gulls = new THREE.Group();
  private camTarget = new THREE.Vector3();
  private camPos = new THREE.Vector3();
  // per-frame scratch vectors (no allocations in update)
  private tmpLook = new THREE.Vector3();
  private tmpOffset = new THREE.Vector3();
  private tmpWant = new THREE.Vector3();
  private lean = 0;
  private wake = 0;
  private callbacks: GameCallbacks;
  private captainLevel = 1;
  private unlockAll = false;
  private motorFuel = MOTOR_FUEL_CAPACITY;
  private motorTravel = 0;
  private lighthouse = createLighthouse();
  private volcano = createVolcanoSteam();
  private landmarks: Landmarks;
  private dockViews: Map<string, DockView>;
  /** Top (world Y) of each port building that carries a UI marker, key `island:piece`. */
  private pieceTops = new Map<string, number>();
  private portGroups = new Map<string, THREE.Group>();
  private currentMarkers = ZONES.flatMap((zone) => zone.current ? [createCurrentMarkers(zone.current)] : []);
  /** Weather (runtime only): sky, waves, rain, rainbow — see engine/weatherFx.ts. */
  readonly weather: WeatherFx;

  constructor(boatId: BoatId, private q: Quality, callbacks: GameCallbacks = {}, time: TimeOfDay = 'morning', season: SeasonId = 'summer') {
    this.look = SEASONS[season];
    this.lookFrom = this.lookTo = this.look;
    this.P = PRESETS[time] as Preset;
    this.skyFrom = this.skyTo = this.P;
    this.callbacks = callbacks;
    const islands = ISLANDS;
    const raw = makeTerrain(islands);
    this.boatId = boatId;
    const def = boatDef(boatId);
    this.layouts = islands.filter((i) => i.port).map((i) => layoutPort(i, raw, def.beam));
    const pads = this.layouts.flatMap((l) => l.pads);
    this.ground = withPads(raw, pads);
    // ice floes of the Ice North: soft obstacles kept clear of the islands and the sea lanes
    const iceZone = ZONES.find((zz) => zz.id === 'ice_north');
    const floes = iceZone ? floeLayout(iceZone, islands, ICE_LANES) : [];
    this.world = {
      ground: this.ground,
      obstacles: [...this.layouts.flatMap((l) => l.obstacles), ...floeObstacles(floes)],
      sailingZones: ZONES.filter((zone) => canSailInZone(zone, boatId, this.captainLevel, this.unlockAll)),
    };

    const lighthouseIsland = island('lighthouse');
    this.lighthouse.tower.position.set(lighthouseIsland.x, this.ground(lighthouseIsland.x, lighthouseIsland.z) - 0.15, lighthouseIsland.z);
    const volcanoIsland = island('volcanic_island');
    this.volcano.group.position.set(volcanoIsland.x, this.ground(volcanoIsland.x, volcanoIsland.z) + 0.5, volcanoIsland.z);
    this.root.add(this.lighthouse.tower, this.volcano.group, ...this.currentMarkers.map(({ group }) => group));
    this.landmarks = createLandmarks(islands, this.layouts, this.ground, !q.post);
    this.root.add(this.landmarks.group);
    this.dockViews = new Map(this.layouts.map((l) => [l.island, dockView(island(l.island), l, this.ground)]));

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
    setCalmSpots(this.layouts.map((l) => l.dock)); // weather never makes the water rough at a pier
    this.waterMat = makeWaterMaterial(depth, P);
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(q.waterSize, q.waterSize, q.waterSegments, q.waterSegments).rotateX(-Math.PI / 2), this.waterMat);
    this.water.frustumCulled = false;
    this.root.add(this.water);
    const hemi = new THREE.HemisphereLight(P.hemiSky, P.hemiGround, P.hemiIntensity);
    this.root.add(hemi);
    this.sun = new THREE.DirectionalLight(P.sunColor, P.sunIntensity);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(q.shadowMap, q.shadowMap);
    Object.assign(this.sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 200 });
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.04;
    this.root.add(this.sun, this.sun.target);
    this.sky = sky.material as THREE.ShaderMaterial;
    this.sun.userData.dir = new THREE.Vector3();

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
    this.pickups = new SeaPickups(this.ground, this.layouts);
    this.pickups.onPickup = (kind) => this.callbacks.onPickup?.(kind);
    this.pickups.setZones(this.world.sailingZones);
    this.root.add(this.pickups.group);

    // buoys mark the way out of each port
    for (const l of this.layouts) {
      for (const s of [-1, 1]) {
        const b = buoy(s < 0 ? '#e2483a' : '#ffffff');
        const x = l.pierEnd.x + l.fwd.x * 9 + l.right.x * s * 5, z = l.pierEnd.z + l.fwd.z * 9 + l.right.z * s * 5;
        this.root.add(b);
        this.floaters.push({ obj: b, x, z, size: 0.3, sink: 0.1, yaw: s });
      }
    }
    for (const f of floes) {
      const obj = makeFloe(f);
      this.root.add(obj);
      this.floaters.push({ obj, x: f.x, z: f.z, size: f.r, sink: f.tall ? 0.25 : 0.2, yaw: f.yaw });
    }
    this.buildGulls();
    this.weather = new WeatherFx({ P, low: !q.post, sky: sky.material as THREE.ShaderMaterial, water: this.waterMat, hemi, sun: this.sun, gulls: this.gulls });
    this.root.add(this.weather.group);
    this.seasonFx = new SeasonFx(!q.post, Math.min(window.devicePixelRatio || 1, q.dpr));
    this.root.add(this.seasonFx.group);
    this.applySky();
  }

  private tint = new THREE.Color();
  private sky!: THREE.ShaderMaterial;
  /** Current season look (a blend while the season changes). */
  private look: SeasonLook;
  private lookFrom: SeasonLook;
  private lookTo: SeasonLook;
  private lookK = 1;
  private seasonFx!: SeasonFx;

  /** Changes the time of day: the sky, light and water blend over ~2.5 s (or at once with `instant`). */
  setTime(id: TimeOfDay, instant = false) {
    const to = PRESETS[id] as Preset;
    if (to === this.skyTo && this.skyK >= 1) return;
    this.skyFrom = this.P; this.skyTo = to; this.skyK = instant ? 1 : 0;
    if (instant) { this.P = to; this.applySky(); }
  }

  /** Changes the season: land colours, trees, sea tint and what floats in the air blend over ~2.5 s. */
  setSeason(id: SeasonId, instant = false) {
    const to = SEASONS[id];
    if (to === this.lookTo && this.lookK >= 1) return;
    this.lookFrom = this.look; this.lookTo = to; this.lookK = instant ? 1 : 0;
    if (instant) { this.look = to; this.applySky(); }
  }

  /** 0..1: how far the boat is inside the Ice North, where it is always winter (blends over its edge). */
  private iceW = 0;
  private iceApplied = 0;
  private effectiveLook(): SeasonLook {
    return this.iceW > 0.001 ? mixValues(this.look, SEASONS.winter, this.iceW) : this.look;
  }

  /** Pushes the current preset into the water, sky, sun, lights and window glow. */
  private applySky() {
    const P = this.P, wu = this.waterMat.uniforms;
    const L = this.effectiveLook();
    this.iceApplied = this.iceW;
    const nightK = Math.min(1, Math.max(0, (P.dark - 0.2) / 0.5));
    this.sky.uniforms.uAurora.value = this.iceW * nightK * nightK * (3 - 2 * nightK);
    wu.uDeep.value.set(P.waterDeep).lerp(this.tint.set(L.waterTint), L.waterAmt);
    wu.uShallow.value.set(P.waterShallow).lerp(this.tint.set(L.waterTint), L.waterAmt);
    wu.uFoam.value.set(P.foam);
    applySeasonLook(L);
    this.weather.snowy = L.snowy;
    wu.uNight.value = P.dark;
    const d = sunDirOf(P);
    (this.sun.userData.dir as THREE.Vector3).set(d.x, d.y, d.z);
    wu.uSunDir.value.set(d.x, d.y, d.z); this.sky.uniforms.uSunDir.value.set(d.x, d.y, d.z);
    this.weather.setPreset(P);
    setNightGlow(P.dark);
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

  setUnlockAll(on: boolean) {
    this.unlockAll = on;
    this.setCaptainLevel(this.captainLevel);
  }

  setCaptainLevel(level: number) {
    this.captainLevel = level;
    this.world.sailingZones = ZONES.filter((zone) => canSailInZone(zone, this.boatId, level, this.unlockAll));
    this.pickups?.setZones(this.world.sailingZones);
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
    prepare(model);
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
      prepare(m);
      m.position.set(p.x, p.y, p.z);
      m.rotation.y = p.yaw;
      m.traverse((o) => { o.userData.piece = p.piece; });
      group.add(m);
      if (p.piece in PORT_PLACE_PIECES) {
        m.updateMatrixWorld(true);
        this.pieceTops.set(`${l.island}:${p.piece}`, new THREE.Box3().setFromObject(m).max.y);
      }
    }));
    this.portGroups.set(l.island, group);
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
        this.bobbers.push(f);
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
    let departure = from && this.departurePoint(from, Math.max(14, this.boatDef.length + 6));
    // moored bow-in: back out far enough that a long hull (the big ship) can turn, but only as far as the water
    // behind the stern stays deep (a neighbouring island can lie straight out from the pier)
    if (from && departure?.backing) departure = this.departurePoint(from, this.backingRoom(from, Math.max(14, this.boatDef.length * 2 + 6)));
    // far ports: follow the lanes port to port, passing outside each port on the way
    const start = from?.island ?? this.nearestPort();
    const chain = start ? seaPath(start, id, (port) => this.canDockAt(port)) : null;
    const via: V2[] = [];
    if (chain && !from && chain.length > 1) via.push(this.approachPoint(chain[0]));
    chain?.slice(0, -1).forEach((port, i) => {
      if (i > 0) via.push(this.approachPoint(port));
      via.push(...laneVia(port, chain[i + 1]));
    });
    this.aimAt(layout.dock.x + layout.fwd.x * 2, layout.dock.z + layout.fwd.z * 2, id, departure, via);
  }

  /** A point in open water in front of a port, where lanes meet. */
  private approachPoint(id: string): V2 {
    const l = this.layouts.find((port) => port.island === id)!;
    const out = Math.max(14, this.boatDef.length + 8);
    return { x: l.dock.x + l.fwd.x * out, z: l.dock.z + l.fwd.z * out };
  }

  private nearestPort(): string | null {
    let best: string | null = null, bestD = Infinity;
    for (const l of this.layouts) {
      if (!this.canDockAt(l.island)) continue;
      const a = this.approachPoint(l.island), d = Math.hypot(a.x - this.boat.x, a.z - this.boat.z);
      if (d < bestD) { bestD = d; best = l.island; }
    }
    return best;
  }

  leavePort() {
    const from = this.layouts.find((port) => port.island === this.dockedAt);
    if (!from) return;
    const departure = this.departurePoint(from, Math.max(22, this.boatDef.length * 2 + 6));
    this.aimAt(departure.x, departure.z, undefined, departure);
  }

  /** How far (up to `want`, at least 14 m) a boat can back straight out of `from` with deep water behind the stern. */
  private backingRoom(from: PortLayout, want: number): number {
    const tail = this.boatDef.length / 2 + 4;
    let room = 14;
    for (let d = 14; d <= want; d += 2) {
      if (this.ground(from.dock.x + from.fwd.x * (d + tail), from.dock.z + from.fwd.z * (d + tail)) > -1.2) break;
      room = d;
    }
    return room;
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

  private aimAt(x: number, z: number, port?: string, departure?: V2 & { backing: boolean }, via?: V2[]) {
    const area = sailingZoneAt(x, z, this.world.sailingZones);
    if (Math.hypot(x - area.center[0], z - area.center[1]) > area.radius) return;
    this.destination = { x, z, port, departure, via: via?.length ? via : undefined };
    this.marker.position.set(x, 0.15, z);
    this.marker.visible = true;
  }

  /**
   * World points where the port UI hangs its markers: above the workshop, shop and task board roofs,
   * and on the pier end (fishing / fish delivery). `fallback` is a point near the moored boat that is
   * always in view, for a marker whose building is behind the camera.
   */
  portAnchors(id: string): { anchors: PortAnchor[]; fallback: V2 & { y: number } } | null {
    const l = this.layouts.find((port) => port.island === id);
    if (!l) return null;
    const anchors: PortAnchor[] = [];
    for (const p of l.pieces) {
      const place = PORT_PLACE_PIECES[p.piece];
      if (!place || anchors.some((a) => a.place === place)) continue;
      const top = this.pieceTops.get(`${id}:${p.piece}`) ?? p.y + 3.5;
      anchors.push({ place, x: p.x, y: top + 1.2, z: p.z });
    }
    anchors.push({ place: 'pier', x: l.pierEnd.x - l.right.x * 1.2 - l.fwd.x * 1.5, y: 2.6, z: l.pierEnd.z - l.right.z * 1.2 - l.fwd.z * 1.5 });
    return { anchors, fallback: { x: l.pierEnd.x - l.fwd.x * 3, y: 3.2, z: l.pierEnd.z - l.fwd.z * 3 } };
  }

  /** Which port place (workshop, shop, task board) a ray hits in the port where the boat is moored. */
  pickPortPlace(ray: THREE.Raycaster): PortPlace | null {
    const group = this.dockedAt ? this.portGroups.get(this.dockedAt) : undefined;
    if (!group) return null;
    for (const hit of ray.intersectObject(group, true)) {
      const place = PORT_PLACE_PIECES[hit.object.userData.piece as string];
      if (place) return place;
      if (hit.object.userData.piece) return null; // something else stands in front
    }
    return null;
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
      const via = this.destination.via;
      if (via?.length) {
        // pass the lane waypoint without slowing down, then head for the next one
        if (Math.hypot(via[0].x - this.boat.x, via[0].z - this.boat.z) > Math.max(7, def.length * 1.2)) {
          return steerTo(this.boat, via[0].x, via[0].z, def);
        }
        via.shift();
        if (!via.length) this.destination.via = undefined;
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
    if (this.skyK < 1) {
      this.skyK = Math.min(1, this.skyK + dt / 2.5);
      const e = this.skyK * this.skyK * (3 - 2 * this.skyK);
      this.P = this.skyK >= 1 ? this.skyTo : mixPreset(this.skyFrom, this.skyTo, e);
      this.applySky();
    }
    if (this.lookK < 1) {
      this.lookK = Math.min(1, this.lookK + dt / 2.5);
      const e = this.lookK * this.lookK * (3 - 2 * this.lookK);
      this.look = this.lookK >= 1 ? this.lookTo : mixValues(this.lookFrom, this.lookTo, e);
      this.applySky();
    }
    // the Ice North is always winter: blend the look over the zone edge
    const ice = ZONES.find((zz) => zz.id === 'ice_north');
    if (ice) {
      const inside = ice.radius - Math.hypot(this.boat.x - ice.center[0], this.boat.z - ice.center[1]);
      const want = Math.min(1, Math.max(0, inside / 45));
      this.iceW += (want - this.iceW) * Math.min(1, dt * 1.2);
      if (Math.abs(this.iceW - this.iceApplied) > 0.01) this.applySky();
    }
    // weather first: this frame's wave boost is shared by the buoyancy below and the water shader
    this.weather.update(dt, t, { x: this.boat.x, z: this.boat.z, captainLevel: this.captainLevel, atSea: !this.dockedAt, zones: ZONES, scene: this.root.parent, camPos: this.camPos, camTarget: this.camTarget });
    this.seasonFx.update(t, this.effectiveLook(), { camPos: this.camPos, camTarget: this.camTarget, rain: this.weather.rainNow, wind: this.weather.windNow, dark: this.P.dark, fov: camera.fov, height: innerHeight });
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
      if (this.gentle) controls.throttle = Math.sign(controls.throttle) * Math.min(Math.abs(controls.throttle), 0.45);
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
    // kid concession (GDD §11.2): roll and pitch are capped, so even storm waves only rock the boat
    // big ships ride out the waves (BoatDef.sway): the steamer rocks half as much, the ship hardly at all
    const sway = def.sway ?? 1;
    const tilt = (a: number) => Math.max(-0.22, Math.min(0.22, a));
    o.rotation.set(tilt(Math.atan2(hR - hL, W * 2) * 0.8 * sway + this.lean), b.yaw, tilt(Math.atan2(hF - hB, L * 2) * 0.8 * sway));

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
    this.pickups.update(dt, t, b, Math.max(def.beam / 2 + 1.4, def.length * 0.35 + 0.4), !this.dockedAt && !this.docking);
    this.lighthouse.update(t);
    this.volcano.update(t);
    this.landmarks.update(t);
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
    const hop = this.dockedAt ? 0.18 : 0.04;
    for (const ob of this.bobbers) ob.position.y = 1.0 + Math.abs(Math.sin(t * 2 + ob.userData.bob)) * hop;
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
    const look = this.tmpLook.set(b.x + f.x * b.speed * 0.8, 0.8, b.z + f.z * b.speed * 0.8);
    const offset = this.tmpOffset.set(0, 12.5 * zoom, 20 * zoom);
    // moored: each port has its own view from the sea, with the island landmark in frame
    const dv = this.dockedAt ? this.dockViews.get(this.dockedAt) : undefined;
    if (dv) {
      look.lerp(this.tmpWant.set(dv.target.x, dv.target.y, dv.target.z), dv.pull);
      offset.set(dv.dir.x * dv.dist * zoom, dv.height * zoom, dv.dir.z * dv.dist * zoom);
    }
    const want = this.tmpWant.copy(look).add(offset);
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
