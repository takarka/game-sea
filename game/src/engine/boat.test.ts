import { describe, it, expect } from 'vitest';
import { stepBoat, steerTo, dockAssist, type BoatState } from './boat';
import { boat, canSailInZone, zone, ISLANDS, island, BOATS, ZONES } from '../content';
import { makeTerrain } from './terrain';
import { layoutPort, dockFor } from './ports';
import { waveScaleAt } from './waves';

const def = boat('rowboat');
const ground = makeTerrain(ISLANDS);
const layouts = ISLANDS.filter((i) => i.port).map((i) => layoutPort(i, ground, def.beam));
const world = { ground, obstacles: layouts.flatMap((l) => l.obstacles), sailingZones: [zone('lagoon')] };

describe('boat', () => {
  it('sails to a tapped point and stops there', () => {
    let s: BoatState = { x: 0, z: -60, yaw: 0, speed: 0, yawRate: 0 };
    const target = { x: 30, z: -50 };
    for (let i = 0; i < 60 * 40; i++) s = stepBoat(s, steerTo(s, target.x, target.z, def), def, 1 / 60, world);
    expect(Math.hypot(s.x - target.x, s.z - target.z)).toBeLessThan(def.length);
    expect(Math.abs(s.speed)).toBeLessThan(0.5);
  });

  it('never drives onto an island', () => {
    const home = island('home');
    let s: BoatState = { x: home.x, z: home.z - 45, yaw: Math.PI / 2 + Math.PI, speed: 0, yawRate: 0 }; // heading +Z, towards the island
    for (let i = 0; i < 60 * 30; i++) s = stepBoat(s, { throttle: 1, steer: 0 }, def, 1 / 60, world);
    expect(ground(s.x, s.z)).toBeLessThan(-0.3);
  });

  it('stays inside the zone', () => {
    let s: BoatState = { x: 0, z: -20, yaw: 0, speed: 0, yawRate: 0 };
    for (let i = 0; i < 60 * 120; i++) s = stepBoat(s, { throttle: 1, steer: 0 }, def, 1 / 60, world);
    const z = zone('lagoon');
    expect(Math.hypot(s.x - z.center[0], s.z - z.center[1])).toBeLessThanOrEqual(z.radius + 0.01);
  });

  it('opens the route to Bamboo Port at level three with a sailboat', () => {
    const green = zone('green_islands');
    expect(canSailInZone(green, 'rowboat', 3)).toBe(false);
    expect(canSailInZone(green, 'sailboat', 2)).toBe(false);
    const sailboat = boat('sailboat');
    const unlocked = { ...world, sailingZones: ZONES.filter((z) => canSailInZone(z, sailboat.id, 3)) };
    const home = dockFor(layouts.find((l) => l.island === 'home')!, sailboat);
    const bamboo = dockFor(layouts.find((l) => l.island === 'bamboo')!, sailboat);
    let s: BoatState = { ...home, speed: 0, yawRate: 0 };
    for (const target of [bamboo, home]) {
      for (let i = 0; i < 60 * 35; i++) {
        s = stepBoat(s, steerTo(s, target.x, target.z, sailboat), sailboat, 1 / 60, unlocked);
      }
      expect(Math.hypot(s.x - target.x, s.z - target.z)).toBeLessThan(sailboat.length);
    }
  });

  it('drifts in the marked current and stays still outside it', () => {
    const green = zone('green_islands');
    const current = green.current!;
    const openWater = { ground: () => -5, obstacles: [], sailingZones: [green] };
    const sailboat = boat('sailboat');
    const [x, z] = current.center;
    const idle = { throttle: 0, steer: 0 };
    const centered = { x, z, yaw: 0, speed: 0, yawRate: 0 };
    const next = stepBoat(centered, idle, sailboat, 1, openWater);
    expect(next.x).toBeCloseTo(x + current.velocity[0]);
    expect(next.z).toBeCloseTo(z + current.velocity[1]);
    const outside = { ...centered, x: x - current.radius - 1 };
    expect(stepBoat(outside, idle, sailboat, 1, openWater)).toEqual(outside);
  });

  it('opens rougher water only after the motorboat unlock', () => {
    const sea = zone('open_sea');
    expect(canSailInZone(sea, 'sailboat', 5)).toBe(false);
    expect(canSailInZone(sea, 'motorboat', 4)).toBe(false);
    expect(canSailInZone(sea, 'motorboat', 5)).toBe(true);
    const [x, z] = sea.center;
    expect(waveScaleAt(x - sea.radius, z)).toBe(1);
    const transition = waveScaleAt(x - sea.radius + 16, z);
    expect(transition).toBeGreaterThan(1);
    expect(transition).toBeLessThan(sea.waves);
    expect(waveScaleAt(x, z)).toBeCloseTo(sea.waves);
  });

  it('every port has a mooring spot in open water', () => {
    for (const l of layouts) expect(ground(l.dock.x, l.dock.z), l.island).toBeLessThan(-0.5);
  });

  it('every boat can moor at every port: whole hull in open water, clear of the pier', () => {
    for (const b of BOATS) for (const l of layouts) {
      const d = dockFor(l, b);
      const f = l.fwd;
      for (const k of [-0.5, 0, 0.5]) {
        const x = d.x + f.x * b.length * k, z = d.z + f.z * b.length * k;
        expect(ground(x, z), `${b.id} at ${l.island} (${k})`).toBeLessThan(-0.3);
      }
      // the pier end is a disc; the boat centre must be outside it by half the beam
      expect(Math.hypot(d.x - l.pierEnd.x, d.z - l.pierEnd.z), `${b.id} at ${l.island}`).toBeGreaterThan(2.3 + b.beam / 2);
    }
  });

  it('docking magnet brings the boat to the mooring spot', () => {
    const d = layouts[0].dock;
    let s: BoatState = { x: d.x + 4, z: d.z + 3, yaw: d.yaw + 0.8, speed: 1, yawRate: 0 };
    let moored = false;
    for (let i = 0; i < 60 * 6 && !moored; i++) ({ s, moored } = dockAssist(s, d, 1 / 60));
    expect(moored).toBe(true);
  });
});
