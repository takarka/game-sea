import type { IslandDef } from './types';

/**
 * Islands. Positions in metres, X = east, Z = south. The first port is the home port.
 * Building slots: `along` = metres along the shore from the pier, `back` = metres inland.
 */
export const ISLANDS: IslandDef[] = [
  {
    id: 'home', name: { kk: 'Бастау аралы', ru: 'Остров Начало' }, zone: 'lagoon',
    x: 0, z: 0, radius: 24, height: 6, seed: 3, trees: 55, flora: 'mixed',
    // horseshoe: a round body, two arms, and a bay between them where the pier is
    lobes: [
      { x: 0, z: -4, rx: 21, rz: 16 },
      { x: -17, z: 8, rx: 6.5, rz: 10.5, h: 0.75 },
      { x: 17, z: 8, rx: 6.5, rz: 10.5, h: 0.75 },
      { x: 0, z: 21, rx: 10, rz: 10, cut: true },
    ],
    // the captain's flag on the east cape, across the bay from the red workshop
    landmark: { kind: 'flag', x: 17, z: 10 },
    dockCamera: { lookUp: 9 },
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
    x: 72, z: -42, radius: 18, height: 4.5, seed: 11, trees: 22, flora: 'leafy',
    // oval, long side to the pier, painted with vegetable beds
    lobes: [{ x: 0, z: 0, rx: 20, rz: 12.5, rot: 1.22 }],
    beds: true,
    landmark: { kind: 'carrot_mill', x: 5, z: -3 },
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
    x: -64, z: -58, radius: 20, height: 7, seed: 23, trees: 40, flora: 'palm',
    // crescent (a banana!): lobes along an arc, horns point west, away from the harbour
    lobes: [
      { x: -11.2, z: -17.8, rx: 7, rz: 4.5, rot: 0.17, h: 0.6 },
      { x: -1.7, z: -12.3, rx: 9, rz: 6.5, rot: 0.87, h: 0.9 },
      { x: 2, z: -2, rx: 10, rz: 8, rot: 1.57 },
      { x: -1.7, z: 8.3, rx: 9, rz: 6.5, rot: 2.27, h: 0.9 },
      { x: -11.2, z: 13.8, rx: 7, rz: 4.5, rot: 2.97, h: 0.6 },
    ],
    landmark: { kind: 'banana_palms', x: -5, z: -11 },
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
    x: 4, z: 146, radius: 20, height: 6, seed: 83, trees: 44, flora: 'leafy',
    // long and narrow, east to west
    lobes: [
      { x: 0, z: 0, rx: 21, rz: 8.5 },
      { x: -9, z: 1, rx: 10, rz: 9, h: 1.1 },
      { x: 10, z: 0.5, rx: 10.5, rz: 10, rot: -0.15 },
    ],
    landmark: { kind: 'bamboo_grove', x: 13, z: 1 },
    port: {
      name: { kk: 'Бамбук порты', ru: 'Бамбуковый порт' }, facing: 90, pierLength: 2,
      hasWorkshop: false, hasShop: true,
      buildings: [
        { piece: 'house_blue', along: -5, back: 6 },
        { piece: 'house_white', along: 6, back: 8 },
        { piece: 'shop', along: -8, back: 12 },
        { piece: 'task_board', along: 4, back: 3 },
        { piece: 'lamp_post', along: -2.5, back: 0.5 },
        { piece: 'lamp_post', along: 2.5, back: 0.5 },
        { piece: 'barrel', along: 3.4, back: 1.6 },
      ],
    },
  },
  {
    id: 'turtle_beach', name: { kk: 'Тасбақалар жағажайы', ru: 'Черепаший пляж' }, zone: 'green_islands',
    x: 56, z: 108, radius: 15, height: 3.5, seed: 104, trees: 14, flora: 'palm',
    // a round shell with a low sand spit for a tail (north-east)
    lobes: [
      { x: 1, z: 0, rx: 13, rz: 11 },
      { x: 15, z: -9, rx: 10, rz: 3, rot: -0.55, h: 0.25 },
    ],
    landmark: { kind: 'turtle_rock', x: 6, z: 1 },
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
  {
    id: 'lighthouse', name: { kk: 'Шамшырақ аралы', ru: 'Остров Маяка' }, zone: 'green_islands',
    x: 48, z: 179, radius: 13, height: 5.5, seed: 115, trees: 5, flora: 'pine',
    // a low rocky base with a steep tooth in the middle, the lighthouse on top
    lobes: [
      { x: 0, z: 1, rx: 12, rz: 11, h: 0.55 },
      { x: 0, z: 0.5, rx: 6.5, rz: 6, h: 1.8 },
    ],
    landmark: { kind: 'lighthouse', x: 0, z: 0 },
    dockCamera: { pull: 0.5, dist: 28, height: 16, lookUp: 10 },
    port: {
      name: { kk: 'Шамшырақ', ru: 'Маяк' }, facing: 90, pierLength: 1,
      hasWorkshop: false, hasShop: false,
      buildings: [
        { piece: 'house_white', along: 6.5, back: 4.5 },
        { piece: 'lamp_post', along: -2.5, back: 0.5 },
        { piece: 'rope_coil', along: 2.6, back: 1.1 },
      ],
    },
  },
  {
    id: 'fishing_village', name: { kk: 'Балықшылар ауылы', ru: 'Рыбацкая деревня' }, zone: 'open_sea',
    x: 166, z: 146, radius: 20, height: 5, seed: 144, trees: 22, flora: 'pine',
    // wide and low, a hill in the north-west
    lobes: [
      { x: 0, z: -2, rx: 22, rz: 15 },
      { x: -12, z: -8, rx: 9, rz: 8, h: 1.3 },
    ],
    landmark: { kind: 'smokehouse', x: -12, z: -1 },
    port: {
      name: { kk: 'Балықшылар ауылы', ru: 'Рыбацкая деревня' }, facing: -90, pierLength: 2,
      hasWorkshop: false, hasShop: true,
      buildings: [
        { piece: 'house_blue', along: -6, back: 8 },
        { piece: 'house_yellow', along: 6, back: 10 },
        { piece: 'house_white', along: 0, back: 15 },
        { piece: 'shop', along: 8, back: 4 },
        { piece: 'task_board', along: -3, back: 2.8 },
        { piece: 'lamp_post', along: -2.5, back: 0.5 },
        { piece: 'rope_coil', along: 2.5, back: 1.4 },
        { piece: 'crate', along: -4.3, back: 3.9 },
      ],
    },
  },
  {
    id: 'volcanic_island', name: { kk: 'Жанартау аралы', ru: 'Вулканический остров' }, zone: 'open_sea',
    x: 227, z: 198, radius: 17, height: 4.2, seed: 166, trees: 10, flora: 'pine', terrain: 'volcanic',
    landmark: { kind: 'volcano', x: 0, z: 0 },
    dockCamera: { pull: 0.4, dist: 32, height: 18, lookUp: 0 },
    port: {
      name: { kk: 'Жанартау аралы', ru: 'Вулканический остров' }, facing: 130, pierLength: 1,
      hasWorkshop: false, hasShop: false,
      buildings: [
        { piece: 'house_white', along: 5, back: 4 },
        { piece: 'task_board', along: -3.3, back: 2.6 },
        { piece: 'lamp_post', along: -2.5, back: 0.5 },
        { piece: 'barrel', along: 2.6, back: 1.4 },
      ],
    },
  },
  {
    id: 'island_city', name: { kk: 'Арал-қала', ru: 'Остров-город' }, zone: 'open_sea',
    x: 229, z: 83, radius: 24, height: 5.5, seed: 192, trees: 24, flora: 'leafy',
    // a flat harbour front and two hills behind it
    lobes: [
      { x: 0, z: 1, rx: 23, rz: 17, h: 0.7 },
      { x: 0, z: -6, rx: 9, rz: 8, h: 0.8 },
      { x: -11, z: -8, rx: 11, rz: 10, h: 1.3 },
      { x: 12, z: -7, rx: 10, rz: 11, h: 1.15 },
    ],
    landmark: { kind: 'clock_tower', x: -11, z: -9 },
    dockCamera: { pull: 0.22, dist: 27 },
    port: {
      name: { kk: 'Арал-қала', ru: 'Остров-город' }, facing: -90, pierLength: 3,
      hasWorkshop: false, hasShop: true,
      buildings: [
        { piece: 'shop', along: -8, back: 5 },
        { piece: 'task_board', along: 4.5, back: 3 },
        { piece: 'house_blue', along: 10, back: 9 },
        { piece: 'house_yellow', along: 3.5, back: 12 },
        { piece: 'house_white', along: -4, back: 13 },
        { piece: 'house_yellow', along: -11, back: 13, rot: 12 },
        { piece: 'house_white', along: 13, back: 15, rot: -12 },
        { piece: 'house_blue', along: 0, back: 20 },
        { piece: 'lamp_post', along: -2.5, back: 0.5 },
        { piece: 'lamp_post', along: 2.5, back: 0.5 },
        { piece: 'crate', along: -4, back: 3 },
        { piece: 'barrel', along: 3.2, back: 1.6 },
        { piece: 'rope_coil', along: -1.9, back: 1.5 },
      ],
    },
  },
  {
    id: 'penguin_bay', name: { kk: 'Пингвиндер порты', ru: 'Пингвиний порт' }, zone: 'ice_north',
    x: -50, z: -215, radius: 20, height: 4.5, seed: 211, trees: 6, flora: 'pine',
    // a snowy shelf with a hill at the back, the bay opens to the south
    lobes: [
      { x: 0, z: 0, rx: 21, rz: 14 },
      { x: 5, z: -9, rx: 10, rz: 8, h: 1.4 },
      { x: -12, z: -4, rx: 7, rz: 7, h: 1.1 },
    ],
    landmark: { kind: 'igloo', x: 4, z: -6 },
    dockCamera: { pull: 0.3, dist: 28 },
    port: {
      name: { kk: 'Пингвиндер порты', ru: 'Пингвиний порт' }, facing: -90, pierLength: 2,
      hasWorkshop: false, hasShop: false,
      buildings: [
        { piece: 'house_blue', along: -7, back: 7 },
        { piece: 'house_white', along: 8, back: 8 },
        { piece: 'task_board', along: 3.4, back: 2.8 },
        { piece: 'lamp_post', along: -2.5, back: 0.5 },
        { piece: 'crate', along: -4.2, back: 3.2 },
        { piece: 'barrel', along: 5.5, back: 1.8 },
        { piece: 'rope_coil', along: 2.2, back: 1.3 },
      ],
    },
  },
  {
    id: 'polar_island', name: { kk: 'Ақ аюлар аралы', ru: 'Остров белых медведей' }, zone: 'ice_north',
    x: 50, z: -285, radius: 22, height: 6, seed: 233, trees: 4, flora: 'pine',
    lobes: [
      { x: 0, z: 0, rx: 22, rz: 15 },
      { x: -6, z: -8, rx: 11, rz: 8, h: 1.5 },
      { x: 12, z: -3, rx: 7, rz: 8, h: 1.2 },
    ],
    landmark: { kind: 'iceberg', x: -6, z: -9 },
    dockCamera: { pull: 0.3, dist: 30 },
    port: {
      name: { kk: 'Ақ аюлар аралы', ru: 'Остров белых медведей' }, facing: -90, pierLength: 2,
      hasWorkshop: false, hasShop: false,
      buildings: [
        { piece: 'house_yellow', along: 7, back: 8 },
        { piece: 'house_white', along: -8, back: 9 },
        { piece: 'task_board', along: -3.4, back: 2.8 },
        { piece: 'lamp_post', along: 2.5, back: 0.5 },
        { piece: 'barrel', along: -5.2, back: 1.8 },
        { piece: 'crate', along: 4.6, back: 3.4 },
      ],
    },
  },
];
