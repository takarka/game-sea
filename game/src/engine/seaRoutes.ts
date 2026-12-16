/**
 * Sea lanes between neighbouring ports. A straight line between far ports can cross an island
 * or leave the sailing zones, so long trips (e.g. from the map) go port to port along these lanes.
 */
export const SEA_LANES: Readonly<Record<string, readonly string[]>> = {
  home: ['bamboo', 'carrot', 'banana'],
  carrot: ['home', 'banana'],
  banana: ['home', 'carrot', 'penguin_bay'],
  bamboo: ['home', 'turtle_beach'],
  turtle_beach: ['bamboo', 'lighthouse'],
  lighthouse: ['turtle_beach', 'fishing_village'],
  fishing_village: ['lighthouse', 'volcanic_island', 'island_city'],
  volcanic_island: ['fishing_village', 'island_city'],
  island_city: ['fishing_village', 'volcanic_island'],
  penguin_bay: ['banana', 'polar_island'],
  polar_island: ['penguin_bay'],
};

/** Extra open-water points on a lane that would otherwise cut across an island (listed for a → b). */
const LANE_VIA: Readonly<Record<string, readonly { x: number; z: number }[]>> = {
  // Banana harbour is south-west of Start island, Start's pier faces north: go round its west side,
  // wide of the small islet north-west of Start (the big ship turns for the next point ~24 m early)
  'banana>home': [{ x: -56, z: 8 }, { x: -62, z: 50 }, { x: -30, z: 66 }, { x: 0, z: 62 }],
  // north from the monkeys' harbour, wide of the east shore of Banana island
  'banana>penguin_bay': [{ x: -28, z: -70 }, { x: -40, z: -130 }],
  // round the east side of Penguin island to the polar island
  'penguin_bay>polar_island': [{ x: 10, z: -195 }],
  // Carrot harbour is south-east of it: round the east side, wide of the small islet north-east of Start
  'carrot>home': [{ x: 60, z: 22 }, { x: 52, z: 56 }, { x: 22, z: 64 }],
};

/** Open-water points between two neighbouring ports (in sailing order). */
export function laneVia(from: string, to: string): { x: number; z: number }[] {
  const there = LANE_VIA[`${from}>${to}`];
  if (there) return [...there];
  const back = LANE_VIA[`${to}>${from}`];
  return back ? [...back].reverse() : [];
}

/**
 * Shortest chain of ports from `from` to `to` (both included) over the lanes, using only ports
 * the boat may visit. Returns null when there is no way.
 */
export function seaPath(from: string, to: string, allowed: (port: string) => boolean): string[] | null {
  if (from === to) return [from];
  const prev = new Map<string, string>([[from, from]]);
  const queue = [from];
  while (queue.length) {
    const here = queue.shift()!;
    for (const next of SEA_LANES[here] ?? []) {
      if (prev.has(next) || !allowed(next)) continue;
      prev.set(next, here);
      if (next === to) {
        const path = [to];
        while (path[0] !== from) path.unshift(prev.get(path[0])!);
        return path;
      }
      queue.push(next);
    }
  }
  return null;
}
