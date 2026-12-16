import type { ZoneDef } from './types';

export const ZONES: ZoneDef[] = [
  {
    id: 'lagoon', name: { kk: 'Жылы лагуна', ru: 'Тёплая лагуна' },
    center: [0, -20], radius: 115, minBoat: 'rowboat', minLevel: 1, waves: 1,
  },
  {
    id: 'green_islands', name: { kk: 'Жасыл аралдар', ru: 'Зелёные острова' },
    center: [0, 136], radius: 100, minBoat: 'sailboat', minLevel: 3, waves: 1,
    current: { center: [34, 137], radius: 10, velocity: [0.8, 0.18] },
  },
  {
    id: 'open_sea', name: { kk: 'Ашық теңіз', ru: 'Открытое море' },
    center: [173, 130], radius: 113, minBoat: 'motorboat', minLevel: 5, waves: 1.38,
  },
  {
    // always winter: ice floes, fog and (at night) the northern lights
    id: 'ice_north', name: { kk: 'Мұзды солтүстік', ru: 'Ледяной север' },
    center: [-10, -245], radius: 138, minBoat: 'steamer', minLevel: 7, waves: 1.5,
  },
];
