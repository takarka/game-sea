import type { BoatDef } from './types';

/** Boats in upgrade order. Models: art/blender/boat_rowboat.py and art/blender/boats.py. */
export const BOATS: BoatDef[] = [
  {
    id: 'rowboat', sway: 1.15, name: { kk: 'Қайық', ru: 'Шлюпка' }, model: 'models/boat_rowboat.glb', scale: 1.25,
    length: 5.3, beam: 2.2, maxSpeed: 4.2, accel: 2.2, turnRate: 1.5, passengers: 1, cargo: 1, level: 1, price: 0,
    captainSeat: [0.06, 0.12, 0, Math.PI], helperSeat: [1.25, 0.2, 0, 0],
    passengerSeats: [[-1.2, 0.16, 0, 0]], cargoSpots: [[-0.62, 0.1, 0.32], [-0.62, 0.1, -0.32]],
  },
  {
    id: 'sailboat', sway: 1, name: { kk: 'Желкенді қайық', ru: 'Парусная лодка' }, model: 'models/boat_sailboat.glb', scale: 1.25,
    length: 6.9, beam: 2.6, maxSpeed: 5.6, accel: 2.0, turnRate: 1.2, passengers: 2, cargo: 2, level: 3, price: 15,
    captainSeat: [-1.25, 0.5, 0, 0], helperSeat: [1.0, 0.55, 0, 0],
  },
  {
    id: 'motorboat', sway: 0.8, name: { kk: 'Моторлы қайық', ru: 'Моторная лодка' }, model: 'models/boat_motorboat.glb', scale: 1.25,
    length: 8.0, beam: 2.8, maxSpeed: 8.0, accel: 3.5, turnRate: 1.1, passengers: 3, cargo: 3, level: 5, price: 25,
    captainSeat: [-0.6, 0.5, -0.22, 0], helperSeat: [-0.6, 0.5, 0.35, 0],
    cargoSpots: [[-1.53, 0.45, -0.33], [-1.53, 0.45, 0.33], [-1.94, 0.45, 0]],
  },
  {
    id: 'steamer', sway: 0.5, name: { kk: 'Пароход', ru: 'Пароход' }, model: 'models/boat_steamer.glb', scale: 1.25,
    length: 13.0, beam: 4.4, maxSpeed: 7.0, accel: 1.6, turnRate: 0.7, passengers: 6, cargo: 6, level: 7, price: 40, crewStands: true,
    captainSeat: [1.55, 0.7, 0.55, 0], helperSeat: [1.55, 0.7, -0.55, 0],
  },
  {
    id: 'ship', sway: 0.3, name: { kk: 'Үлкен кеме', ru: 'Большой корабль' }, model: 'models/boat_ship.glb', scale: 1.25,
    length: 20.0, beam: 6.0, maxSpeed: 9.0, accel: 1.2, turnRate: 0.5, passengers: 10, cargo: 10, level: 10, price: 60, crewStands: true,
    captainSeat: [-1.25, 3.07, 0.9, 0], helperSeat: [-1.25, 3.07, -0.9, 0],
  },
];
