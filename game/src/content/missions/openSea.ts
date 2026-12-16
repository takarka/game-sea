import type { MissionDef } from '../types';

export const OPEN_SEA_MISSIONS: MissionDef[] = [
  {
    id: 'open_sea_warm_scarf',
    title: { kk: 'Саматқа жылы мойынорағыш', ru: 'Тёплый шарф для Самата' },
    giver: 'mira', board: 'fishing_village', zone: 'open_sea', minLevel: 5, repeatable: true,
    reward: { shells: 7, stars: 2 },
    card: ['parcel:blue', 'arrow', 'lighthouse'],
    intro: {
      id: 'm_open_sea_scarf_intro',
      kk: 'Саматқа жылы мойынорағыш тоқыдым. Көк қорапты шамшыраққа апарып берші!',
      ru: 'Я связала Самату тёплый шарф. Отвези синюю коробку к маяку!',
    },
    done: {
      id: 'm_open_sea_scarf_done', speaker: 'keeper',
      kk: 'Мойынорағыш қандай жылы! Рақмет, капитан!',
      ru: 'Какой тёплый шарф! Спасибо, капитан!',
    },
    steps: [
      { type: 'load_parcels', parcels: [{ color: 'blue', count: 1 }], at: 'fishing_village' },
      { type: 'unload_parcels', at: 'lighthouse' },
    ],
  },
  {
    id: 'open_sea_pumice',
    title: { kk: 'Үш жеңіл тас', ru: 'Три лёгких камешка' },
    giver: 'ayan', board: 'volcanic_island', zone: 'open_sea', minLevel: 5, repeatable: true,
    reward: { shells: 8, stars: 2 },
    card: ['pumice', 'pumice', 'pumice'],
    intro: {
      id: 'm_open_sea_pumice_intro',
      kk: 'Мына тастар суға батпайды! Жақын жүзіп барып, үш тасты жинап көрейік.',
      ru: 'Эти камешки держатся на воде! Подплыви и собери три.',
    },
    done: {
      id: 'm_open_sea_pumice_done',
      kk: 'Бір, екі, үш! Үш тас та табылды. Рақмет, капитан!',
      ru: 'Один, два, три! Все камешки найдены. Спасибо, капитан!',
    },
    steps: [{ type: 'collect', item: 'pumice', count: 3, area: { x: 207, z: 160, r: 10 } }],
  },
  {
    id: 'open_sea_port_mail',
    title: { kk: 'Порт поштасы', ru: 'Портовая почта' },
    giver: 'archie', board: 'island_city', zone: 'open_sea', minLevel: 5, repeatable: true,
    reward: { shells: 9, stars: 2 },
    card: ['parcel:blue', 'island:fishing_village', 'parcel:yellow', 'island:volcanic_island'],
    intro: {
      id: 'm_open_sea_port_mail_intro',
      kk: 'Екі сәлемдеме дайын! Алдымен көк қорапты Мираға Балықшылар ауылына апар. Сосын сары қорапты Жанартау аралындағы Аянға жеткіз.',
      ru: 'Две посылки готовы! Сначала отвези синюю коробку Мире в Рыбацкую деревню. Потом жёлтую — Аяну на Вулканический остров.',
    },
    done: {
      id: 'm_open_sea_port_mail_done', speaker: 'ayan',
      kk: 'Мира көк қорапты алды. Міне, менің сары қорабым! Рақмет, капитан!',
      ru: 'Мира получила синюю коробку. А вот и моя жёлтая! Спасибо, капитан!',
    },
    steps: [
      {
        type: 'load_parcels', at: 'island_city', parcels: [{ color: 'blue', count: 1 }, { color: 'yellow', count: 1 }],
        hint: { kk: 'Екі қорап та қайықта. Алдымен Мираға жүземіз!', ru: 'Обе коробки в лодке. Сначала плывём к Мире!' },
      },
      {
        type: 'unload_parcels', at: 'fishing_village', parcels: [{ color: 'blue', count: 1 }],
        hint: { kk: 'Мира көк қорапты алды. Енді сары қорапты Аянға апарамыз!', ru: 'Мира получила синюю. Теперь везём жёлтую Аяну!' },
      },
      { type: 'unload_parcels', at: 'volcanic_island', parcels: [{ color: 'yellow', count: 1 }] },
    ],
  },
];
