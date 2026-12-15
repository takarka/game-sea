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
  {
    id: 'lagoon_maksat_visit',
    title: { kk: 'Мақсат досына барады', ru: 'Максат едет к друзьям' },
    giver: 'maimyl', board: 'banana', zone: 'lagoon', minLevel: 1, repeatable: true,
    reward: { shells: 5, stars: 2 },
    card: ['resident:maimyl', 'arrow', 'island:carrot'],
    intro: {
      id: 'm_maksat_visit_intro',
      kk: 'Мен Сәбіз аралындағы достарыма барғым келеді. Апарасың ба?',
      ru: 'Я хочу в гости к друзьям на Морковный остров. Отвезёшь меня?',
    },
    done: { id: 'm_maksat_visit_done', kk: 'Қандай қуаныш! Рахмет, капитан!', ru: 'Как здорово! Спасибо, капитан!' },
    steps: [
      { type: 'board_passenger', resident: 'maimyl', at: 'banana' },
      { type: 'drop_passenger', resident: 'maimyl', at: 'carrot' },
    ],
  },
  {
    id: 'lagoon_yellow_gift',
    title: { kk: 'Сары сыйлық', ru: 'Жёлтый подарок' },
    giver: 'akzhan', board: 'carrot', zone: 'lagoon', minLevel: 1, repeatable: true,
    reward: { shells: 4, stars: 1 },
    card: ['parcel:yellow', 'arrow', 'resident:akzhan_granny'],
    intro: {
      id: 'm_yellow_gift_intro',
      kk: 'Әжеме сары сыйлық дайындадым. Жеткізіп бересің бе?',
      ru: 'Я приготовила жёлтый подарок для бабушки. Отвезёшь?',
    },
    done: { id: 'm_yellow_gift_done', kk: 'Қандай әдемі сыйлық! Рахмет, балам!', ru: 'Какой красивый подарок! Спасибо, дорогой!' },
    steps: [
      { type: 'load_parcels', parcels: [{ color: 'yellow', count: 1 }], at: 'carrot' },
      { type: 'unload_parcels', at: 'banana' },
    ],
  },
  {
    id: 'lagoon_blue_parcels',
    title: { kk: 'Екі көк қорап', ru: 'Две синие коробки' },
    giver: 'sheber', board: 'banana', zone: 'lagoon', minLevel: 1, repeatable: true,
    reward: { shells: 6, stars: 2 },
    card: ['parcel:blue', 'parcel:blue', 'arrow', 'resident:sheber'],
    intro: {
      id: 'm_blue_parcels_intro',
      kk: 'Шеберханаға екі көк қорап керек. Әкеліп бересің бе?',
      ru: 'Для мастерской нужны две синие коробки. Привезёшь?',
    },
    done: { id: 'm_blue_parcels_done', kk: 'Бір, екі! Екі қорап та келді. Рахмет!', ru: 'Раз, два! Обе коробки на месте. Спасибо!' },
    steps: [
      { type: 'load_parcels', parcels: [{ color: 'blue', count: 2 }], at: 'banana' },
      { type: 'unload_parcels', at: 'home' },
    ],
  },
  {
    id: 'lagoon_akzhan_to_sheber',
    title: { kk: 'Ақжан шеберханада', ru: 'Ақжан в мастерской' },
    giver: 'akzhan', board: 'carrot', zone: 'lagoon', minLevel: 1, repeatable: true,
    reward: { shells: 5, stars: 2 },
    card: ['resident:akzhan', 'arrow', 'island:home'],
    intro: {
      id: 'm_akzhan_sheber_intro',
      kk: 'Менің қайығым бұзылды. Шебер атаға апарасың ба?',
      ru: 'У меня сломалась игрушечная лодочка. Отвезёшь меня к Шебер-ате?',
    },
    done: { id: 'm_akzhan_sheber_done', kk: 'Шебер ата менің қайығымды жөндеп берді!', ru: 'Шебер-ата починил мою лодочку!' },
    steps: [
      { type: 'board_passenger', resident: 'akzhan', at: 'carrot' },
      { type: 'drop_passenger', resident: 'akzhan', at: 'home' },
    ],
  },
  {
    id: 'lagoon_clean_west',
    title: { kk: 'Батыс жағалауды тазалайық', ru: 'Уберём западный берег' },
    giver: 'maimyl', board: 'banana', zone: 'lagoon', minLevel: 1, repeatable: true,
    reward: { shells: 6, stars: 2 },
    card: ['trash', 'net', 'fish:happy'],
    intro: {
      id: 'm_clean_west_intro',
      kk: 'Біздің аралдың жанында қоқыс жүзіп жүр. Бірге жинайық!',
      ru: 'Возле нашего острова плавает мусор. Давай уберём вместе!',
    },
    done: { id: 'm_clean_west_done', kk: 'Қандай таза теңіз! Рахмет!', ru: 'Какое чистое море! Спасибо!' },
    steps: [{ type: 'collect', item: 'trash', count: 4, area: { x: -30, z: -35, r: 16 } }],
  },
];
