import type { LevelDef } from './types';

/** Captain levels: total stars needed and what opens (GDD §8). */
export const LEVELS: LevelDef[] = [
  { level: 1, stars: 0, unlocks: { kk: 'Қайық, Жылы лагуна', ru: 'Шлюпка, Тёплая лагуна' } },
  { level: 2, stars: 5, unlocks: { kk: 'Шеберханада бояу', ru: 'Покраска в мастерской' } },
  { level: 3, stars: 12, unlocks: { kk: 'Желкенді қайық, Жасыл аралдар, балық аулау', ru: 'Парусная лодка, Зелёные острова, рыбалка' } },
  { level: 4, stars: 20, unlocks: { kk: 'Маяк', ru: 'Маяк' } },
  { level: 5, stars: 30, unlocks: { kk: 'Моторлы қайық, жанармай, Ашық теңіз', ru: 'Моторная лодка, топливо, Открытое море' } },
  { level: 6, stars: 42, unlocks: { kk: 'Жаңа тапсырмалар', ru: 'Новые задания' } },
  { level: 7, stars: 56, unlocks: { kk: 'Пароход, Мұзды солтүстік', ru: 'Пароход, Ледяной север' } },
  { level: 8, stars: 72, unlocks: { kk: 'Жаңа тапсырмалар', ru: 'Новые задания' } },
  { level: 9, stars: 90, unlocks: { kk: 'Жаңа тапсырмалар', ru: 'Новые задания' } },
  { level: 10, stars: 110, unlocks: { kk: 'Үлкен кеме', ru: 'Большой корабль' } },
];
