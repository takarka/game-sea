import type { MissionDef } from '../types';

/** Missions of zone 1 "Тёплая лагуна". Each object is one task card on a task board. */
export const LAGOON_MISSIONS: MissionDef[] = [
  {
    id: 'lagoon_granny_visit',
    title: { kk: 'Ақжан әжесіне барады', ru: 'Ақжан едет к бабушке' },
    giver: 'akzhan', board: 'carrot', zone: 'lagoon', minLevel: 1, repeatable: true,
    reward: { shells: 5, stars: 2 },
    card: ['resident:akzhan', 'arrow', 'island:banana'],
    intro: {
      id: 'm_granny_intro',
      kk: 'Ақжан әжесіне қонаққа барғысы келеді. Апарайық па?',
      ru: 'Ақжан хочет в гости к бабушке на Банановый остров. Отвезём?',
    },
    done: { id: 'm_granny_done', kk: 'Әжесі қатты қуанды! Жарайсың, капитан!', ru: 'Бабушка так рада! Молодец, капитан!' },
    steps: [
      { type: 'board_passenger', resident: 'akzhan', at: 'carrot' },
      { type: 'drop_passenger', resident: 'akzhan', at: 'banana' },
    ],
  },
  {
    id: 'lagoon_red_parcel',
    title: { kk: 'Қызыл сәлемдеме', ru: 'Красная посылка' },
    giver: 'maimyl', board: 'home', zone: 'lagoon', minLevel: 1, repeatable: true,
    reward: { shells: 4, stars: 1 },
    card: ['parcel:red', 'arrow', 'resident:maimyl'],
    intro: {
      id: 'm_red_parcel_intro',
      kk: 'Маймылға қызыл сәлемдеме керек! Қызыл қорапты тап.',
      ru: 'Обезьянке нужна красная посылка! Найди красную коробку.',
    },
    done: { id: 'm_red_parcel_done', kk: 'Міне, қызыл қорап! Рахмет!', ru: 'Вот она, красная коробка! Спасибо!' },
    steps: [
      { type: 'load_parcels', parcels: [{ color: 'red', count: 1 }], at: 'home' },
      { type: 'unload_parcels', at: 'banana' },
    ],
  },
  {
    id: 'lagoon_clean_sea',
    title: { kk: 'Теңізді тазалайық', ru: 'Уберём море' },
    giver: 'akzhan', board: 'home', zone: 'lagoon', minLevel: 1, repeatable: true,
    reward: { shells: 6, stars: 2 },
    card: ['trash', 'net', 'fish:happy'],
    intro: {
      id: 'm_clean_intro',
      kk: 'Ой, теңізде қоқыс бар! Балықтар мұңайып жүр. Жинайық!',
      ru: 'Ой, в море мусор! Рыбки грустят. Давай соберём!',
    },
    done: { id: 'm_clean_done', kk: 'Теңіз тап-таза! Балықтар қуанып жатыр!', ru: 'Море чистое! Рыбки радуются!' },
    steps: [{ type: 'collect', item: 'trash', count: 5, area: { x: 30, z: -30, r: 22 } }],
  },
];
