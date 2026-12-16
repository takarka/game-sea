import type { BoatDef, ZoneDef } from '../content/types';
import type { HeightFn } from './terrain';
import type { Obstacle, V2 } from './ports';

/** Boat motion on the water plane. Pure data → easy to test, independent of rendering. */
export interface BoatState { x: number; z: number; yaw: number; speed: number; yawRate: number }
export interface Controls { throttle: number; steer: number }
export interface World { ground: HeightFn; obstacles: Obstacle[]; sailingZones: readonly ZoneDef[] }

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const forward = (yaw: number): V2 => ({ x: Math.cos(yaw), z: -Math.sin(yaw) });

/** Kid-friendly auto-pilot: turn towards the point and slow down when close. */
export function steerTo(s: BoatState, tx: number, tz: number, def: BoatDef): Controls {
  const dx = tx - s.x, dz = tz - s.z, dist = Math.hypot(dx, dz);
  if (dist < def.length * 0.35) return { throttle: 0, steer: 0 };
  const diff = wrapAngle(Math.atan2(-dz, dx) - s.yaw);
  const steer = clamp(diff * 2.2, -1, 1);
  const throttle = clamp(dist / (def.length * 1.6), 0, 1) * (1 - Math.min(Math.abs(diff) / Math.PI, 0.65));
  return { throttle, steer };
}

function shallow(w: World, x: number, z: number) { return w.ground(x, z) > -0.35; }

function distToSeg(p: V2, a: V2, b: V2) {
  const abx = b.x - a.x, abz = b.z - a.z, l2 = abx * abx + abz * abz;
  const t = l2 ? clamp(((p.x - a.x) * abx + (p.z - a.z) * abz) / l2, 0, 1) : 0;
  const cx = a.x + abx * t, cz = a.z + abz * t;
  return { d: Math.hypot(p.x - cx, p.z - cz), nx: p.x - cx, nz: p.z - cz };
}

/** Inside an overlap, use the zone with the most room before the edge. */
export function sailingZoneAt(x: number, z: number, zones: readonly ZoneDef[]) {
  const clearance = (zone: ZoneDef) => zone.radius - Math.hypot(x - zone.center[0], z - zone.center[1]);
  return zones.reduce((best, zone) => clearance(zone) > clearance(best) ? zone : best);
}

export function stepBoat(s: BoatState, c: Controls, def: BoatDef, dt: number, w: World): BoatState {
  // zone edge: a soft current turns the boat back towards the middle
  const area = sailingZoneAt(s.x, s.z, w.sailingZones);
  const [cx, cz] = area.center;
  const fromC = Math.hypot(s.x - cx, s.z - cz);
  let steer = c.steer;
  if (fromC > area.radius - 12) {
    const home = wrapAngle(Math.atan2(-(cz - s.z), cx - s.x) - s.yaw);
    const k = clamp((fromC - (area.radius - 12)) / 12, 0, 1);
    steer = clamp(steer * (1 - k) + Math.sign(home) * k, -1, 1);
  }
  const target = clamp(c.throttle, -0.3, 1) * def.maxSpeed;
  const dv = target - s.speed;
  const speed = s.speed + clamp(dv, -def.accel * 1.6 * dt, def.accel * dt);
  const grip = 0.35 + 0.65 * clamp(Math.abs(speed) / def.maxSpeed * 2, 0, 1);
  const wantRate = steer * def.turnRate * grip * Math.sign(speed || 1);
  const yawRate = s.yawRate + (wantRate - s.yawRate) * clamp(dt * 4, 0, 1);
  const yaw = wrapAngle(s.yaw + yawRate * dt);
  const f = forward(yaw);
  const current = area.current;
  const strength = current ? clamp(1 - Math.hypot(s.x - current.center[0], s.z - current.center[1]) / current.radius, 0, 1) : 0;
  let x = s.x + (f.x * speed + (current?.velocity[0] ?? 0) * strength) * dt;
  let z = s.z + (f.z * speed + (current?.velocity[1] ?? 0) * strength) * dt;
  let v = speed;

  // land: probe bow, middle and stern; on touch, stop softly and slide back (never sink, never crash)
  const half = def.length / 2;
  const probes = [0.95, 0, -0.95].map((k) => ({ x: x + f.x * half * k, z: z + f.z * half * k }));
  if (probes.some((p) => shallow(w, p.x, p.z))) {
    x = s.x; z = s.z; v = -Math.sign(speed) * Math.min(Math.abs(speed) * 0.25, 0.6);
  }
  // pier / rocks: push out of capsules
  const rad = def.beam / 2;
  for (const o of w.obstacles) {
    for (const k of [0.8, 0, -0.8]) {
      const p = { x: x + f.x * half * k, z: z + f.z * half * k };
      const { d, nx, nz } = distToSeg(p, o.a, o.b);
      const min = o.r + rad;
      if (d < min && d > 1e-4) { const push = (min - d) / d; x += nx * push; z += nz * push; v *= 0.9; }
    }
  }
  // hard limit
  const limit = sailingZoneAt(x, z, w.sailingZones);
  const [limitX, limitZ] = limit.center;
  const distance = Math.hypot(x - limitX, z - limitZ);
  if (distance > limit.radius) {
    x = limitX + ((x - limitX) / distance) * limit.radius;
    z = limitZ + ((z - limitZ) / distance) * limit.radius;
  }
  return { x, z, yaw, speed: v, yawRate };
}

/** Gentle "magnet" to the mooring spot. Returns the new state and whether the boat is moored. */
export function dockAssist(s: BoatState, dock: { x: number; z: number; yaw: number }, dt: number): { s: BoatState; moored: boolean } {
  const k = clamp(dt * 1.8, 0, 1);
  // moor with the bow to the sea or to the shore — whichever is closer to the current heading
  const alt = wrapAngle(dock.yaw + Math.PI);
  const goal = Math.abs(wrapAngle(dock.yaw - s.yaw)) < Math.abs(wrapAngle(alt - s.yaw)) ? dock.yaw : alt;
  const ns = {
    x: s.x + (dock.x - s.x) * k,
    z: s.z + (dock.z - s.z) * k,
    yaw: wrapAngle(s.yaw + wrapAngle(goal - s.yaw) * k),
    speed: s.speed * (1 - k),
    yawRate: 0,
  };
  const moored = Math.hypot(dock.x - ns.x, dock.z - ns.z) < 0.25 && Math.abs(wrapAngle(goal - ns.yaw)) < 0.05;
  return { s: ns, moored };
}
