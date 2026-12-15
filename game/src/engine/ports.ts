import type { IslandDef, PortPiece } from '../content/types';
import type { HeightFn } from './terrain';

export interface V2 { x: number; z: number }
export interface Placed { piece: PortPiece | 'pier_straight' | 'pier_end'; x: number; y: number; z: number; yaw: number }
export interface Obstacle { a: V2; b: V2; r: number }
export interface Pad { x: number; z: number; r: number; y: number }
export interface PortLayout {
  island: string;
  shore: V2;
  fwd: V2;       // from the island towards the sea, along the pier
  right: V2;     // right-hand side when looking at the island from the sea
  pierEnd: V2;
  /** Where a boat moors (beside the pier end) and its heading (bow to the sea). */
  dock: { x: number; z: number; yaw: number };
  pieces: Placed[];
  obstacles: Obstacle[];
  pads: Pad[];
}

/** Which way the front of each Blender piece faces in glTF space. */
const FRONT: Partial<Record<Placed['piece'], '+x' | '-z'>> = { workshop: '+x', lamp_post: '+x', pier_straight: '+x', pier_end: '+x' };
const PAD: Partial<Record<PortPiece, number>> = { workshop: 6.5, house_yellow: 3, house_blue: 2.8, house_white: 3.1, shop: 3.4, task_board: 1.6 };
const PIER = 4, PIER_END = 4.2;

export const yawOf = (dir: V2) => Math.atan2(-dir.z, dir.x); // model +X → dir
function yawFor(piece: Placed['piece'], fwd: V2, extraDeg = 0) {
  const base = FRONT[piece] === '+x' ? Math.atan2(-fwd.z, fwd.x) : Math.atan2(-fwd.x, -fwd.z);
  return base + (extraDeg * Math.PI) / 180;
}

/** Works out where the pier, buildings and mooring spot of a port go, from the island data. */
export function layoutPort(is: IslandDef, rawHeight: HeightFn, boatBeam = 2.2): PortLayout {
  const port = is.port!;
  const a = (port.facing * Math.PI) / 180;
  const fwd = { x: Math.cos(a), z: -Math.sin(a) };
  const right = { x: fwd.z, z: -fwd.x };
  let d = 0;
  while (d < is.radius * 2.5 && rawHeight(is.x + fwd.x * d, is.z + fwd.z * d) > 0.3) d += 0.25;
  const shore = { x: is.x + fwd.x * d, z: is.z + fwd.z * d };
  const at = (along: number, out: number) => ({ x: shore.x + right.x * along + fwd.x * out, z: shore.z + right.z * along + fwd.z * out });

  const pieces: Placed[] = [];
  const pads: Pad[] = [];
  for (const b of port.buildings) {
    const p = at(b.along, -b.back);
    const r = PAD[b.piece];
    const y = Math.max(0.6, rawHeight(p.x, p.z));
    if (r) pads.push({ x: p.x, z: p.z, r, y });
    pieces.push({ piece: b.piece, x: p.x, y, z: p.z, yaw: yawFor(b.piece, fwd, b.rot) });
  }
  for (let k = 0; k < port.pierLength; k++) {
    const p = at(0, -1 + PIER / 2 + k * PIER);
    pieces.push({ piece: 'pier_straight', x: p.x, y: 0, z: p.z, yaw: yawFor('pier_straight', fwd) });
  }
  const pierEnd = at(0, -1 + port.pierLength * PIER + PIER_END / 2);
  pieces.push({ piece: 'pier_end', ...pierEnd, y: 0, yaw: yawFor('pier_end', fwd) });
  const dockP = { x: pierEnd.x + right.x * (PIER_END / 2 + boatBeam / 2 + 0.6), z: pierEnd.z + right.z * (PIER_END / 2 + boatBeam / 2 + 0.6) };
  return {
    island: is.id, shore, fwd, right, pierEnd,
    dock: { ...dockP, yaw: yawOf(fwd) },
    pieces, pads,
    obstacles: [
      { a: shore, b: pierEnd, r: 1.3 },
      { a: pierEnd, b: pierEnd, r: PIER_END / 2 + 0.2 },
    ],
  };
}

/**
 * Mooring spot for a particular boat: beside the pier end, as far out as its width needs.
 * Long boats are moved seaward so the stern stays at the pier end and the bow points to the sea.
 */
export function dockFor(l: PortLayout, boat: { beam: number; length: number }): PortLayout['dock'] {
  const lat = PIER_END / 2 + boat.beam / 2 + 0.6;
  const out = Math.max(0, boat.length / 2 - PIER_END / 2 - 1);
  return {
    x: l.pierEnd.x + l.right.x * lat + l.fwd.x * out,
    z: l.pierEnd.z + l.right.z * lat + l.fwd.z * out,
    yaw: l.dock.yaw,
  };
}

/** Terrain with building pads levelled, so houses stand flat. */
export function withPads(height: HeightFn, pads: Pad[]): HeightFn {
  return (x, z) => flattenAt(x, z, height(x, z), pads);
}
export function flattenAt(x: number, z: number, y: number, pads: Pad[]): number {
  for (const p of pads) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d > p.r * 1.8) continue;
    const t = d <= p.r ? 1 : 1 - (d - p.r) / (p.r * 0.8);
    const s = t * t * (3 - 2 * t);
    y = y + (p.y - y) * s;
  }
  return y;
}
