import type { Phrase } from './types';

export const FISHING_PORT = 'turtle_beach';
export const FISH_DELIVERY_PORT = 'bamboo';
export const FISHING_LEVEL = 3;
export const FISH_RELEASE_SHELLS = 2;
export const FISH_DELIVERY_SHELLS = 3;

export const FISHING_LINES = {
  ready: { id: 'fishing_ready', speaker: 'alem', kk: 'Қармақты таста. Қалтқы қозғалғанда, оны бас!', ru: 'Закинь удочку. Когда поплавок закачается, нажми на него!' },
  biting: { id: 'fishing_biting', speaker: 'alem', kk: 'Балық ілінді! Қалтқыны бас!', ru: 'Клюёт! Нажми на поплавок!' },
  caught: { id: 'fishing_caught', speaker: 'alem', kk: 'Балық ұсталды! Оны босат немесе Айшаға апар.', ru: 'Рыбка попалась! Отпусти её или отвези Айше.' },
} satisfies Record<string, Phrase>;
