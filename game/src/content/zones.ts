import type { ZoneDef } from './types';

export const ZONES: ZoneDef[] = [
  {
    id: 'lagoon', name: { kk: 'Жылы лагуна', ru: 'Тёплая лагуна' },
    center: [0, -20], radius: 115, minBoat: 'rowboat', minLevel: 1, waves: 1,
  },
  // Next zones are added here (see docs/ARCHITECTURE.md): green_islands, open_sea, north.
];
