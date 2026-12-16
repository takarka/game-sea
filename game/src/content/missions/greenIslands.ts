import type { MissionDef } from '../types';

export const LIGHTHOUSE_MISSION_ID = 'green_light_the_lighthouse';

export const GREEN_ISLANDS_MISSIONS: MissionDef[] = [
  {
    id: 'green_turtle_parcel',
    title: { kk: 'Томиге сәлемдеме', ru: 'Посылка для Томи' },
    giver: 'aisha', board: 'bamboo', zone: 'green_islands', minLevel: 3, repeatable: true,
    reward: { shells: 6, stars: 2 },
    card: ['parcel:green', 'arrow', 'resident:tomi'],
    intro: {
      id: 'm_turtle_parcel_intro',
      kk: 'Жасыл қорапты тасбақа Томиге жеткізіп бересің бе? Ол Тасбақалар жағажайында күтіп тұр.',
      ru: 'Отвезёшь зелёную коробку черепашке Томи? Он ждёт на Черепашьем пляже.',
    },
    done: {
      id: 'm_turtle_parcel_done', speaker: 'tomi',
      kk: 'Қорапты әкелгеніңе рақмет, капитан!',
      ru: 'Спасибо за посылку, капитан!',
    },
    steps: [
      { type: 'load_parcels', parcels: [{ color: 'green', count: 1 }], at: 'bamboo' },
      { type: 'unload_parcels', at: 'turtle_beach' },
    ],
  },
  {
    id: LIGHTHOUSE_MISSION_ID,
    title: { kk: 'Шамшырақ сөніп қалды', ru: 'Маяк погас' },
    giver: 'aisha', board: 'bamboo', zone: 'green_islands', minLevel: 4, repeatable: false,
    reward: { shells: 8, stars: 3 },
    card: ['bulb', 'oil', 'arrow', 'lighthouse'],
    intro: {
      id: 'm_lighthouse_intro',
      kk: 'Шамшырақ сөніп қалды! Менен шамды, Томиден майды ал. Екеуін де Саматқа апаршы.',
      ru: 'Маяк погас! Возьми у меня лампочку, у Томи — масло. Отвези всё смотрителю Самату.',
    },
    done: {
      id: 'm_lighthouse_done', speaker: 'keeper',
      kk: 'Шамшырақ қайта жанды! Рақмет, капитан. Енді қайықтар жолды көреді!',
      ru: 'Маяк снова светит! Спасибо, капитан. Теперь лодки увидят дорогу!',
    },
    steps: [
      {
        type: 'load_parcels', parcels: [{ color: 'yellow', count: 1 }], at: 'bamboo',
        hint: { kk: 'Шам қайықта! Енді Томиге жүземіз.', ru: 'Лампочка в лодке! Теперь плывём к Томи.' },
      },
      {
        type: 'load_parcels', parcels: [{ color: 'blue', count: 1 }], at: 'turtle_beach',
        hint: { kk: 'Томи майды берді. Енді шамшыраққа!', ru: 'Томи дал масло. Теперь — к маяку!' },
      },
      { type: 'unload_parcels', at: 'lighthouse' },
    ],
  },
];
