import type { ZoneDef } from './types';

export const ZONES: ZoneDef[] = [
  {
    id: 'lagoon', name: { kk: 'Жылы лагуна', ru: 'Тёплая лагуна' },
    center: [0, -20], radius: 115, minBoat: 'rowboat', minLevel: 1, waves: 1,
  },
  {
    id: 'green_islands', name: { kk: 'Жасыл аралдар', ru: 'Зелёные острова' },
    center: [0, 136], radius: 100, minBoat: 'sailboat', minLevel: 3, waves: 1,
  },
];
