import * as THREE from 'three';
import { ISLANDS } from '../content';
import type { ZoneDef } from '../content/types';
import type { PortLayout } from './ports';
import type { HeightFn } from './terrain';
import { waveHeight } from './waves';

/**
 * Stage 7 «находки в море»: shells float on the open water of the zones the boat may sail in,
 * a few per zone, and come back slowly after being picked up. Now and then a bottle with a
 * picture inside floats by (a sticker for the album, or 3 shells).
 * Shells are two InstancedMeshes (shell + glow ring), so a dozen of them cost two draw calls.
 */
export type PickupKind = 'shell' | 'bottle';

export const SHELLS_PER_ZONE = 6;
const SHELL_RESPAWN = 45;      // seconds until a picked shell floats up somewhere else
const BOTTLE_RESPAWN = 150;    // bottles are rare
const PORT_CLEARANCE = 18;     // metres kept free around each pier and mooring spot
const MAX_SHELLS = 24;

export interface Spot { x: number; z: number }

/** A random open-water point inside the zone: not on land, not by an island, not inside a port. */
export function pickSpot(zone: ZoneDef, rnd: () => number, ground: HeightFn, ports: PortLayout[], avoid: Spot[] = []): Spot | null {
  for (let tries = 0; tries < 200; tries++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * zone.radius * 0.82;
    const x = zone.center[0] + Math.cos(a) * r, z = zone.center[1] + Math.sin(a) * r;
    if (ground(x, z) > -1.4) continue;
    if (ISLANDS.some((i) => Math.hypot(i.x - x, i.z - z) < i.radius + 5)) continue;
    if (ports.some((p) => Math.hypot(p.pierEnd.x - x, p.pierEnd.z - z) < PORT_CLEARANCE || Math.hypot(p.dock.x - x, p.dock.z - z) < PORT_CLEARANCE)) continue;
    if (avoid.some((s) => Math.hypot(s.x - x, s.z - z) < 7)) continue;
    return { x, z };
  }
  return null;
}

interface Item { kind: PickupKind; zone: string; x: number; z: number; yaw: number; gone: number; respawnAt: number; obj?: THREE.Object3D }

function shellGeometry(): THREE.BufferGeometry {
  // a scallop: a flattened half-dome with ribs (few segments + flat shading make the ribs)
  const g = new THREE.SphereGeometry(0.42, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2);
  g.scale(1, 0.5, 0.85);
  return g;
}

function makeBottle(): THREE.Group {
  const g = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({ color: '#8fd3e8', roughness: 0.15, transparent: true, opacity: 0.75 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.7, 12), glass);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.17, 0.25, 10), glass);
  neck.position.y = 0.47;
  const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.12, 8), new THREE.MeshStandardMaterial({ color: '#c58b52' }));
  cork.position.y = 0.64;
  const paper = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.45, 8), new THREE.MeshStandardMaterial({ color: '#fff2c4', emissive: '#ffcf5a', emissiveIntensity: 0.35 }));
  const b = new THREE.Group();
  b.add(body, neck, cork, paper);
  b.rotation.z = Math.PI / 2 - 0.2;
  b.traverse((o) => { (o as THREE.Mesh).castShadow = true; });
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.85, 1.1, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#ffd84d', transparent: true, opacity: 0.85, depthWrite: false }),
  );
  ring.position.y = -0.1;
  ring.renderOrder = 2;
  g.add(b, ring);
  return g;
}

export class SeaPickups {
  readonly group = new THREE.Group();
  onPickup: (kind: PickupKind) => void = () => {};
  private items: Item[] = [];
  private zones: readonly ZoneDef[] = [];
  private shells: THREE.InstancedMesh;
  private glows: THREE.InstancedMesh;
  private rnd = Math.random;
  private clock = 0;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private p = new THREE.Vector3();
  private s = new THREE.Vector3();

  constructor(private ground: HeightFn, private ports: PortLayout[]) {
    this.shells = new THREE.InstancedMesh(shellGeometry(), new THREE.MeshStandardMaterial({ color: '#ffb09e', roughness: 0.5, flatShading: true, emissive: '#ff8a70', emissiveIntensity: 0.15 }), MAX_SHELLS);
    this.glows = new THREE.InstancedMesh(
      new THREE.RingGeometry(0.62, 0.8, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, depthWrite: false }),
      MAX_SHELLS,
    );
    this.glows.renderOrder = 2;
    this.shells.castShadow = true;
    for (const im of [this.shells, this.glows]) { im.count = 0; im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); }
    this.group.add(this.shells, this.glows);
  }

  /** Floating finds, for tests and the dev console. */
  list(): { kind: PickupKind; x: number; z: number }[] {
    return this.items.filter((i) => i.gone < 0 && i.respawnAt <= this.clock).map(({ kind, x, z }) => ({ kind, x, z }));
  }

  /** The zones the boat may sail in changed (a new level or boat): fill the new ones. */
  setZones(zones: readonly ZoneDef[]) {
    this.zones = zones;
    const ids = new Set(zones.map((z) => z.id));
    for (const it of this.items.filter((i) => !ids.has(i.zone))) it.obj?.removeFromParent();
    this.items = this.items.filter((i) => ids.has(i.zone));
    for (const zone of zones) {
      if (this.items.some((i) => i.zone === zone.id)) continue;
      for (let k = 0; k < SHELLS_PER_ZONE; k++) this.spawn('shell', zone, 0);
      // the first bottle of a zone floats up a little later
      this.spawn('bottle', zone, 20 + this.rnd() * 40);
    }
  }

  private spawn(kind: PickupKind, zone: ZoneDef, delay: number, item?: Item) {
    const spot = pickSpot(zone, this.rnd, this.ground, this.ports, this.items.filter((i) => i !== item));
    if (!spot) return;
    const it = item ?? { kind, zone: zone.id, x: 0, z: 0, yaw: 0, gone: -1, respawnAt: 0 };
    Object.assign(it, { x: spot.x, z: spot.z, yaw: this.rnd() * 6.28, gone: -1, respawnAt: this.clock + delay });
    if (kind === 'bottle') {
      it.obj?.removeFromParent();
      it.obj = makeBottle();
      it.obj.visible = false;
      this.group.add(it.obj);
    }
    if (!item) this.items.push(it);
  }

  update(dt: number, t: number, boat: { x: number; z: number }, reach: number, canCollect: boolean) {
    this.clock = t;
    let n = 0;
    for (const it of this.items) {
      const waiting = it.respawnAt > t;
      if (it.gone >= 0) {
        it.gone += dt;
        if (it.gone >= 0.6) {
          const zone = this.zones.find((z) => z.id === it.zone);
          if (zone) this.spawn(it.kind, zone, it.kind === 'shell' ? SHELL_RESPAWN : BOTTLE_RESPAWN, it);
          continue;
        }
      } else if (!waiting && canCollect && Math.hypot(boat.x - it.x, boat.z - it.z) < reach) {
        it.gone = 0;
        this.onPickup(it.kind);
      }
      const k = it.gone >= 0 ? it.gone / 0.6 : 0;
      const y = waveHeight(it.x, it.z, t) + 0.04 + k * 2.2;
      const scale = it.gone >= 0 ? Math.max(0.01, 1 + k * 0.8 - k * k * 1.6) : 1;
      const spin = it.yaw + t * 0.4 + k * 12;
      if (it.kind === 'bottle') {
        if (!it.obj) continue;
        it.obj.visible = !waiting;
        it.obj.position.set(it.x, y, it.z);
        it.obj.rotation.set(Math.sin(t * 1.3 + it.yaw) * 0.15, spin, Math.cos(t * 1.1 + it.yaw) * 0.12);
        it.obj.scale.setScalar(scale);
        continue;
      }
      if (waiting || n >= MAX_SHELLS) continue;
      this.e.set(Math.sin(t * 1.4 + it.yaw) * 0.18, spin, Math.cos(t * 1.2 + it.yaw) * 0.18);
      this.q.setFromEuler(this.e);
      this.m.compose(this.p.set(it.x, y, it.z), this.q, this.s.setScalar(scale));
      this.shells.setMatrixAt(n, this.m);
      // the glow ring stays on the water and swells while the shell jumps out
      const pulse = 1 + Math.sin(t * 3 + it.yaw) * 0.08 + k * 1.5;
      this.m.compose(this.p.set(it.x, waveHeight(it.x, it.z, t) + 0.03, it.z), this.q.identity(), this.s.setScalar(it.gone >= 0 ? pulse * (1 - k) + 0.01 : pulse));
      this.glows.setMatrixAt(n, this.m);
      n++;
    }
    this.shells.count = this.glows.count = n;
    this.shells.instanceMatrix.needsUpdate = this.glows.instanceMatrix.needsUpdate = true;
  }
}
