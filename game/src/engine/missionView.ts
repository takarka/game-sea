import * as THREE from 'three';
import { mission, resident } from '../content';
import type { BoatDef, KidColor } from '../content/types';
import { currentTarget, type MissionRun } from './missions';
import type { PortLayout } from './ports';
import type { HeightFn } from './terrain';
import { waveHeight } from './waves';
import { loadActor, type Actor } from './characters';
import { mulberry } from './noise';

const PARCEL_COLORS: Record<KidColor, string> = {
  red: '#e2483a', blue: '#3b7be0', yellow: '#ffc93d', green: '#4cb050', orange: '#ff8a2a', purple: '#9a5bd6', pink: '#ff8fb8', white: '#f4f4f4',
};
const std = (color: string, emissive?: string) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.6, emissive: emissive ?? '#000000', emissiveIntensity: emissive ? 0.6 : 0 });

/** Big golden arrow that hangs over the place where the boat should go. */
function makeBeacon(): THREE.Group {
  const g = new THREE.Group();
  const gold = std('#ffcc33', '#ffb000');
  const tip = new THREE.Mesh(new THREE.ConeGeometry(1.0, 1.5, 20), gold);
  tip.rotation.x = Math.PI; tip.position.y = 0.75;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.6, 16), gold);
  shaft.position.y = 2.3;
  const edge = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.08, 8, 24), std('#ffffff'));
  edge.rotation.x = Math.PI / 2; edge.position.y = 1.5;
  g.add(tip, shaft, edge);
  g.traverse((o) => { (o as THREE.Mesh).castShadow = true; });
  return g;
}

function makeRing(r: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.RingGeometry(r - 0.25, r, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#ffe680', transparent: true, opacity: 0.9, depthWrite: false }),
  );
  m.renderOrder = 2;
  return m;
}

/** One glowing golden chevron on the water, pointing toward the goal (+Z in local space). */
function makeChevron(): THREE.Mesh {
  const s = new THREE.Shape();
  s.moveTo(0, 0.9);
  s.lineTo(0.75, -0.35);
  s.lineTo(0.35, -0.35);
  s.lineTo(0, 0.28);
  s.lineTo(-0.35, -0.35);
  s.lineTo(-0.75, -0.35);
  s.closePath();
  const geo = new THREE.ShapeGeometry(s).rotateX(Math.PI / 2);
  const m = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({ color: '#ffd84d', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }),
  );
  m.renderOrder = 2;
  return m;
}

/** A piece of litter: bottle or bag, with a soft glow ring so a child sees it can be picked up. */
function makeTrash(kind: number): THREE.Group {
  const g = new THREE.Group();
  if (kind % 2 === 0) {
    const glass = new THREE.MeshStandardMaterial({ color: '#5fbf7a', roughness: 0.2, transparent: true, opacity: 0.9 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.55, 12), glass);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.13, 0.22, 10), glass);
    neck.position.y = 0.38;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.07, 10), std('#e2483a'));
    cap.position.y = 0.52;
    const b = new THREE.Group(); b.add(body, neck, cap);
    b.rotation.z = Math.PI / 2 - 0.25;
    g.add(b);
  } else {
    const bag = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 8), std('#f4f4f4'));
    bag.scale.set(1, 0.6, 0.85);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.03, 6, 12), std('#f4f4f4'));
    handle.position.y = 0.2;
    g.add(bag, handle);
  }
  const glow = makeRing(0.95);
  (glow.material as THREE.MeshBasicMaterial).color.set('#ffffff');
  glow.position.y = -0.05;
  g.add(glow);
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh && o !== glow) (o as THREE.Mesh).castShadow = true; });
  return g;
}

function makePumice(index: number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'collect:pumice';
  const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.43), std('#e6c6a2'));
  stone.scale.set(1.2, 0.67, 0.88);
  stone.rotation.set(0.17, index * 0.66, -0.18);
  stone.position.y = 0.13;
  stone.castShadow = true;
  const pore = std('#977763');
  for (const [x, z, size] of [[-0.15, 0.04, 0.066], [0.09, 0.1, 0.045], [0.19, -0.12, 0.06]]) {
    const dot = new THREE.Mesh(new THREE.CircleGeometry(size, 7).rotateX(-Math.PI / 2), pore);
    dot.position.set(x, 0.39 - Math.abs(x) * 0.22, z);
    group.add(dot);
  }
  const ring = makeRing(1.05);
  ring.position.y = -0.015;
  group.add(stone, ring);
  return group;
}

function makeCrate(color: string): THREE.Group {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), std(color));
  box.position.y = 0.21;
  const ribbonMat = std('#fff6d8');
  const r1 = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.08), ribbonMat); r1.position.y = 0.21;
  const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.44), ribbonMat); r2.position.y = 0.21;
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.03, 6, 12), ribbonMat); bow.position.y = 0.46;
  g.add(box, r1, r2, bow);
  g.traverse((o) => { (o as THREE.Mesh).castShadow = true; });
  return g;
}

interface Litter { obj: THREE.Group; x: number; z: number; yaw: number; gone: number }

/**
 * Everything a mission shows in the world: the beacon over the goal, litter to pick up,
 * parcels and passengers in the boat, and a guest who just arrived on a pier.
 * It is driven by `sync(run)` (from the saved mission state) and `update()` every frame.
 */
export class MissionView {
  readonly group = new THREE.Group();
  /** Called when the boat picks up a floating item. */
  onCollect: (item: string) => void = () => {};
  private beacon = makeBeacon();
  private ring = makeRing(3.2);
  private trail: THREE.Mesh[] = Array.from({ length: 6 }, () => makeChevron());
  private target: { x: number; z: number; island?: string } | null = null;
  private litter: Litter[] = [];
  private litterKey = '';
  private litterItem = 'trash';
  private boatModel: THREE.Object3D | null = null;
  private boatDef: BoatDef | null = null;
  private crates = new THREE.Group();
  private aboard = new Map<string, Actor>();
  private guests: { actor: Actor; until: number }[] = [];
  private run: MissionRun | null = null;
  private clock = 0;

  constructor(private layouts: PortLayout[], private ground: HeightFn, private base: string) {
    this.beacon.visible = this.ring.visible = false;
    this.group.add(this.beacon, this.ring);
    for (const c of this.trail) { c.visible = false; this.group.add(c); }
  }

  /** Screen-space direction (degrees, 0 = up, 90 = right) and distance in metres from boat to goal. */
  getNav(boat: { x: number; z: number }): { angleDeg: number; distance: number } | null {
    if (!this.target || !this.beacon.visible) return null;
    const dx = this.target.x - boat.x;
    const dz = this.target.z - boat.z;
    return { angleDeg: (Math.atan2(dx, -dz) * 180) / Math.PI, distance: Math.hypot(dx, dz) };
  }

  /** The boat changed: move parcels and passengers into the new one. */
  attach(boatModel: THREE.Object3D, def: BoatDef) {
    this.boatModel = boatModel;
    this.boatDef = def;
    this.crates.userData.skipPaint = true;
    boatModel.add(this.crates);
    for (const a of this.aboard.values()) { a.root.userData.skipPaint = true; boatModel.add(a.root); }
    this.seatPassengers();
  }

  sync(run: MissionRun | null, dockedAt: string | null) {
    const prev = this.run;
    this.run = run;
    const def = run ? mission(run.id) : null;

    // where to go
    const tgt = def && run ? currentTarget(def, run) : null;
    if (tgt?.island) {
      const l = this.layouts.find((x) => x.island === tgt.island);
      this.target = l ? { x: l.dock.x, z: l.dock.z, island: tgt.island } : null;
    } else if (tgt?.area) {
      this.target = { x: tgt.area.x, z: tgt.area.z };
    } else this.target = null;
    this.ring.visible = this.beacon.visible = !!this.target && !(this.target.island && this.target.island === dockedAt);

    // parcels in the boat
    this.crates.clear();
    const spots = this.boatDef?.cargoSpots ?? [[-0.6, 0.1, 0]];
    let i = 0;
    for (const p of run?.cargo ?? []) {
      for (let k = 0; k < p.count; k++, i++) {
        const c = makeCrate(PARCEL_COLORS[p.color]);
        const s = spots[i % spots.length];
        c.position.set(s[0], s[1] + Math.floor(i / spots.length) * 0.42, s[2]);
        c.rotation.y = i * 0.4;
        this.crates.add(c);
      }
    }

    // passengers: board new ones, the ones who left become guests on the pier
    const want = new Set(run?.aboard ?? []);
    for (const [id, a] of this.aboard) {
      if (!want.has(id)) {
        a.root.removeFromParent();
        this.aboard.delete(id);
        if (dockedAt) this.addGuest(id, dockedAt, a);
      }
    }
    for (const id of want) if (!this.aboard.has(id)) void this.board(id);
    if (!run && prev) for (const a of this.aboard.values()) a.root.removeFromParent();

    // litter for a collect step
    const step = def && run && !run.finished ? def.steps[run.step] : null;
    if (step?.type === 'collect' && run) {
      const key = `${run.id}:${run.step}`;
      if (key !== this.litterKey) {
        this.clearLitter();
        this.litterKey = key;
        this.litterItem = step.item;
        const rnd = mulberry(run.id.length * 31 + run.step);
        const left = step.count - run.collected;
        for (let n = 0, tries = 0; n < left && tries < 400; tries++) {
          const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * step.area.r;
          const x = step.area.x + Math.cos(a) * r, z = step.area.z + Math.sin(a) * r;
          if (this.ground(x, z) > -1.2 || this.litter.some((l) => Math.hypot(l.x - x, l.z - z) < 5)) continue;
          const obj = step.item === 'pumice' ? makePumice(n) : makeTrash(n);
          this.group.add(obj);
          this.litter.push({ obj, x, z, yaw: rnd() * 6.28, gone: -1 });
          n++;
        }
      }
    } else {
      this.clearLitter();
    }
  }

  /** Residents who are in the boat right now (hidden on their pier). */
  get passengers(): string[] { return [...this.aboard.keys()]; }

  private clearLitter() {
    for (const l of this.litter) l.obj.removeFromParent();
    this.litter = [];
    this.litterKey = '';
  }

  private async board(id: string) {
    const r = resident(id);
    if (!r?.model) return;
    const a = await loadActor(this.base + r.model);
    if (!this.run?.aboard.includes(id) || this.aboard.has(id)) return;
    this.aboard.set(id, a);
    this.boatModel?.add(a.root);
    this.seatPassengers();
  }

  private seatPassengers() {
    const def = this.boatDef;
    if (!def) return;
    const seats = def.passengerSeats ?? [[def.helperSeat[0] - 0.6, def.helperSeat[1], def.helperSeat[2] + 0.5, def.helperSeat[3]]];
    const local = 1.1 / def.scale;
    [...this.aboard.values()].forEach((a, k) => {
      const s = seats[k % seats.length];
      a.root.position.set(s[0], s[1] - (a.hipsY - 0.05) * local, s[2]);
      a.root.rotation.y = s[3];
      a.root.scale.setScalar(local);
      a.pose('Sit', 'Idle', 0);
    });
  }

  private addGuest(id: string, islandId: string, actor: Actor) {
    const l = this.layouts.find((x) => x.island === islandId);
    if (!l) return;
    actor.root.name = `guest:${id}`;
    actor.root.scale.setScalar(1.1);
    actor.root.position.set(l.pierEnd.x - l.fwd.x * 2.2 + l.right.x * 1.6, 1.0, l.pierEnd.z - l.fwd.z * 2.2 + l.right.z * 1.6);
    actor.root.rotation.y = Math.atan2(-l.fwd.z, l.fwd.x);
    actor.pose('Cheer', undefined, 0.1);
    this.group.add(actor.root);
    this.guests.push({ actor, until: this.clock + 25 });
  }

  update(dt: number, t: number, boat: { x: number; z: number }) {
    this.clock = t;
    if (this.target && this.litterItem === 'pumice') {
      let closest = Infinity;
      for (const item of this.litter) {
        if (item.gone >= 0) continue;
        const distance = Math.hypot(item.x - boat.x, item.z - boat.z);
        if (distance < closest) {
          closest = distance;
          this.target.x = item.x;
          this.target.z = item.z;
        }
      }
    }
    if (this.target && this.beacon.visible) {
      const h = this.target.island ? 6.5 : 4.5;
      this.beacon.position.set(this.target.x, h + Math.sin(t * 3) * 0.5, this.target.z);
      this.beacon.rotation.y = t * 1.2;
      this.ring.position.set(this.target.x, waveHeight(this.target.x, this.target.z, t) + 0.08, this.target.z);
      const s = 1 + ((t * 0.6) % 1) * 0.5;
      this.ring.scale.setScalar(s);
      (this.ring.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1.5 - s) * 2;
      // far away: make the arrow bigger so it is seen from across the lagoon
      const far = Math.hypot(boat.x - this.target.x, boat.z - this.target.z);
      this.beacon.scale.setScalar(THREE.MathUtils.clamp(far / 35, 1, 2.2));

      // glowing breadcrumb chevrons on the water from the boat toward the goal
      const dx = this.target.x - boat.x, dz = this.target.z - boat.z;
      const yaw = Math.atan2(dx, dz);
      const start = (this.boatDef?.length ?? 4) * 0.7 + 2.5;
      const step = 4.2;
      this.trail.forEach((c, idx) => {
        const d = start + idx * step;
        if (far < 8 || d > far - 3.5) { c.visible = false; return; }
        const px = boat.x + (dx / far) * d;
        const pz = boat.z + (dz / far) * d;
        c.visible = true;
        c.position.set(px, waveHeight(px, pz, t) + 0.16, pz);
        c.rotation.y = yaw;
        const pulse = 0.5 + 0.5 * Math.sin(t * 4.5 - idx * 0.9);
        c.scale.setScalar(0.85 + pulse * 0.25);
        (c.material as THREE.MeshBasicMaterial).opacity = 0.4 + pulse * 0.5;
      });
    } else {
      for (const c of this.trail) c.visible = false;
    }
    const reach = Math.max((this.boatDef?.beam ?? 2) / 2 + 1.6, (this.boatDef?.length ?? 4) * 0.35 + 0.45);
    for (const l of this.litter) {
      if (l.gone >= 0) {
        l.gone += dt;
        const k = l.gone / 0.5;
        l.obj.position.y += dt * 4;
        l.obj.scale.setScalar(Math.max(0.01, 1 - k));
        if (k >= 1) l.obj.removeFromParent();
        continue;
      }
      l.obj.position.set(l.x, waveHeight(l.x, l.z, t) + 0.05, l.z);
      l.obj.rotation.set(Math.sin(t * 1.4 + l.yaw) * 0.15, l.yaw + t * 0.3, Math.cos(t * 1.2 + l.yaw) * 0.15);
      if (Math.hypot(boat.x - l.x, boat.z - l.z) < reach) {
        l.gone = 0;
        this.onCollect(this.litterItem);
      }
    }
    this.litter = this.litter.filter((l) => l.gone < 0.5);
    for (const a of this.aboard.values()) a.update(dt);
    for (const g of this.guests) g.actor.update(dt);
    const old = this.guests.filter((g) => t > g.until);
    for (const g of old) g.actor.root.removeFromParent();
    if (old.length) this.guests = this.guests.filter((g) => t <= g.until);
  }
}
