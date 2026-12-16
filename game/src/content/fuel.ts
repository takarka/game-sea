import type { Phrase } from './types';

export const MOTOR_FUEL_CAPACITY = 24;
export const MOTOR_FUEL_METRES_PER_UNIT = 15;
export const REFUEL_PRICE = 3;
export const ROWING_SPEED = 3.6;

export const FUEL_EMPTY_LINE = {
  id: 'fuel_empty', speaker: 'alem',
  kk: 'Жанармай бітті! Портқа ескекпен жетеміз.',
  ru: 'Топливо кончилось! До порта доплывём на вёслах.',
} satisfies Phrase;
