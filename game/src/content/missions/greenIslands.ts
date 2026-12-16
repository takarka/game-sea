import type { MissionDef } from '../types';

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
];
