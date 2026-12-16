import type { IslandDef } from './types';

/**
 * Islands. Positions in metres, X = east, Z = south. The first port is the home port.
 * Building slots: `along` = metres along the shore from the pier, `back` = metres inland.
 */
export const ISLANDS: IslandDef[] = [
  {
    id: 'home', name: { kk: 'Бастау аралы', ru: 'Остров Начало' }, zone: 'lagoon',
    x: 0, z: 0, radius: 24, height: 6, seed: 3, trees: 55, flora: 'mixed',
    port: {
      name: { kk: 'Бастау порты', ru: 'Порт Начало' }, facing: -90, pierLength: 2,
      hasWorkshop: true, hasShop: true,
      buildings: [
        { piece: 'workshop', along: -11, back: 4, rot: 0 },
        { piece: 'task_board', along: 4, back: 3 },
        { piece: 'shop', along: 9, back: 6 },
        { piece: 'house_yellow', along: -2, back: 10 },
        { piece: 'house_blue', along: 6, back: 13 },
        { piece: 'lamp_post', along: -2.5, back: 0.5 },
        { piece: 'lamp_post', along: 2.5, back: 0.5 },
        { piece: 'barrel', along: 1.8, back: 2 },
        { piece: 'crate', along: -3.4, back: 2.2 },
      ],
    },
  },
  {
    id: 'carrot', name: { kk: 'Сәбіз аралы', ru: 'Морковный остров' }, zone: 'lagoon',
    x: 72, z: -42, radius: 18, height: 4.5, seed: 11, trees: 30, flora: 'leafy',
    port: {
      name: { kk: 'Қояндар порты', ru: 'Порт кроликов' }, facing: 200, pierLength: 1,
      hasWorkshop: false, hasShop: true,
      buildings: [
        { piece: 'house_white', along: -5, back: 6 },
        { piece: 'task_board', along: 4, back: 3 },
        { piece: 'shop', along: 8, back: 8 },
        { piece: 'lamp_post', along: -2.5, back: 0.5 },
        { piece: 'crate', along: 2.2, back: 1.8 },
      ],
    },
  },
  {
    id: 'banana', name: { kk: 'Банан аралы', ru: 'Банановый остров' }, zone: 'lagoon',
    x: -64, z: -58, radius: 20, height: 7, seed: 23, trees: 45, flora: 'palm',
    port: {
      name: { kk: 'Маймылдар порты', ru: 'Порт обезьянок' }, facing: -20, pierLength: 1,
      hasWorkshop: true, hasShop: false,
      buildings: [
        { piece: 'workshop', along: -10, back: 4 },
        { piece: 'house_yellow', along: 5, back: 7 },
        { piece: 'task_board', along: 3, back: 2.5 },
        { piece: 'lamp_post', along: 2.5, back: 0.5 },
        { piece: 'barrel', along: -2.4, back: 1.6 },
      ],
    },
  },
  // Small islets without a port: scenery and landmarks.
  { id: 'islet_a', name: { kk: 'Кішкентай арал', ru: 'Островок' }, zone: 'lagoon', x: 34, z: 26, radius: 6, height: 2, seed: 51, trees: 4, flora: 'palm' },
  { id: 'islet_b', name: { kk: 'Тасты арал', ru: 'Каменный островок' }, zone: 'lagoon', x: -26, z: 30, radius: 7, height: 3, seed: 61, trees: 5, flora: 'pine' },
  { id: 'islet_c', name: { kk: 'Шағала аралы', ru: 'Остров чаек' }, zone: 'lagoon', x: 10, z: -88, radius: 9, height: 3.5, seed: 71, trees: 9, flora: 'leafy' },
  {
    id: 'bamboo', name: { kk: 'Бамбук аралы', ru: 'Бамбуковый остров' }, zone: 'green_islands',
    x: 4, z: 146, radius: 20, height: 6, seed: 83, trees: 52, flora: 'leafy',
    port: {
      name: { kk: 'Бамбук порты', ru: 'Бамбуковый порт' }, facing: 90, pierLength: 2,
      hasWorkshop: false, hasShop: false,
      buildings: [
        { piece: 'house_blue', along: -5, back: 6 },
        { piece: 'house_white', along: 6, back: 8 },
        { piece: 'task_board', along: 4, back: 3 },
        { piece: 'lamp_post', along: -2.5, back: 0.5 },
        { piece: 'lamp_post', along: 2.5, back: 0.5 },
        { piece: 'barrel', along: 3.4, back: 1.6 },
      ],
    },
  },
  {
    id: 'turtle_beach', name: { kk: 'Тасбақалар жағажайы', ru: 'Черепаший пляж' }, zone: 'green_islands',
    x: 56, z: 108, radius: 15, height: 3.5, seed: 104, trees: 16, flora: 'palm',
    port: {
      name: { kk: 'Тасбақалар жағажайы', ru: 'Черепаший пляж' }, facing: 180, pierLength: 1,
      hasWorkshop: false, hasShop: false,
      buildings: [
        { piece: 'house_yellow', along: -5, back: 5 },
        { piece: 'lamp_post', along: 2.5, back: 0.5 },
        { piece: 'barrel', along: -2.8, back: 1.8 },
      ],
    },
  },
];
