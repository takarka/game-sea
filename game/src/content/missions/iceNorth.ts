import type { MissionDef } from '../types';

/** Ice North (GDD chapter 4 "Северное сияние"): scarves for the penguins, a bear cub on a floe. */
export const ICE_NORTH_MISSIONS: MissionDef[] = [
  {
    id: 'ice_north_scarves',
    title: { kk: 'Пингвиндерге жылы мойынорағыш', ru: 'Тёплые шарфы для пингвинов' },
    giver: 'pogo', board: 'penguin_bay', zone: 'ice_north', minLevel: 7, repeatable: true,
    reward: { shells: 10, stars: 2 },
    card: ['parcel:red', 'island:polar_island', 'arrow', 'island:penguin_bay'],
    intro: {
      id: 'm_ice_north_scarves_intro',
      kk: 'Бізге суық! Умка бізге қызыл мойынорағыштар тоқыды. Ақ аюлар аралынан әкеліп берші!',
      ru: 'Нам холодно! Умка связала нам красные шарфы. Привези их с острова белых медведей!',
    },
    done: {
      id: 'm_ice_north_scarves_done',
      kk: 'Қандай жылы! Енді пингвиндер тоңбайды. Рақмет, капитан!',
      ru: 'Как тепло! Теперь пингвины не замёрзнут. Спасибо, капитан!',
    },
    steps: [
      {
        type: 'load_parcels', parcels: [{ color: 'red', count: 2 }], at: 'polar_island',
        hint: { kk: 'Мойынорағыштар Умкада. Ақ аюлар аралына жүзіңіз!', ru: 'Шарфы у Умки. Плывём на остров белых медведей!' },
      },
      { type: 'unload_parcels', at: 'penguin_bay' },
    ],
  },
  {
    id: 'ice_north_cub',
    title: { kk: 'Бобо үйге қайтады', ru: 'Бобо едет домой' },
    giver: 'umka', board: 'polar_island', zone: 'ice_north', minLevel: 7, repeatable: false,
    reward: { shells: 14, stars: 3 },
    card: ['resident:bobo', 'island:penguin_bay', 'arrow', 'island:polar_island'],
    intro: {
      id: 'm_ice_north_cub_intro',
      kk: 'Менің Бобом мұз табағымен ағып кетті! Ол Пингвиндер портында. Оны үйге алып келші!',
      ru: 'Мой Бобо уплыл на льдине! Он в Пингвином порту. Привези его домой!',
    },
    done: {
      id: 'm_ice_north_cub_done',
      kk: 'Бобо, балам! Рақмет, капитан! Енді біз үйдеміз!',
      ru: 'Бобо, малыш! Спасибо, капитан! Теперь мы дома!',
    },
    steps: [
      { type: 'board_passenger', resident: 'bobo', at: 'penguin_bay' },
      { type: 'drop_passenger', resident: 'bobo', at: 'polar_island' },
    ],
  },
  {
    id: 'ice_north_floes',
    title: { kk: 'Мұзды таза ету', ru: 'Чистая вода' },
    giver: 'pogo', board: 'penguin_bay', zone: 'ice_north', minLevel: 7, repeatable: true,
    reward: { shells: 9, stars: 2 },
    card: ['trash', 'trash', 'trash'],
    intro: {
      id: 'm_ice_north_floes_intro',
      kk: 'Мұз арасында қоқыс жүзіп жүр. Үшеуін жинап көрейік!',
      ru: 'Среди льдин плавает мусор. Давай соберём три штуки!',
    },
    done: {
      id: 'm_ice_north_floes_done',
      kk: 'Су таза! Пингвиндер қуанып жүр. Рақмет!',
      ru: 'Вода чистая! Пингвины рады. Спасибо!',
    },
    steps: [{ type: 'collect', item: 'trash', count: 3, area: { x: -10, z: -180, r: 14 } }],
  },
  {
    id: 'ice_north_fish_mail',
    title: { kk: 'Балық сәлемдемесі', ru: 'Рыбная посылка' },
    giver: 'umka', board: 'polar_island', zone: 'ice_north', minLevel: 8, repeatable: true,
    reward: { shells: 10, stars: 2 },
    card: ['parcel:blue', 'island:penguin_bay', 'arrow', 'resident:pogo'],
    intro: {
      id: 'm_ice_north_fish_mail_intro',
      kk: 'Пингвиндер үшін көк қорапта балық бар. Пого күтіп отыр!',
      ru: 'В синей коробке рыба для пингвинов. Пого уже ждёт!',
    },
    done: {
      id: 'm_ice_north_fish_mail_done', speaker: 'pogo',
      kk: 'Ммм, балық! Рақмет, капитан!',
      ru: 'Ммм, рыба! Спасибо, капитан!',
    },
    steps: [
      { type: 'load_parcels', parcels: [{ color: 'blue', count: 1 }], at: 'polar_island' },
      { type: 'unload_parcels', at: 'penguin_bay' },
    ],
  },
];
