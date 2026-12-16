import type { ResidentDef } from './types';

/**
 * Islanders. Add a new animal here (and, when the model is ready, put its GLB into
 * public/models/characters/ and set `model`;
 * models are built by art/blender/characters.py). Missions refer to residents by id.
 */
export const RESIDENTS: ResidentDef[] = [
  {
    id: 'archie', name: { kk: 'Арчи жанат', ru: 'Енот Арчи' }, species: 'raccoon', color: '#9da1ac', home: 'island_city',
    portrait: 'portraits/archie.svg',
    greeting: { id: 'archie_hello', speaker: 'archie', kk: 'Үлкен портқа қош келдің!', ru: 'Добро пожаловать в большой порт!' },
  },
  {
    id: 'ayan', name: { kk: 'Аян кәмшат', ru: 'Выдра Аян' }, species: 'otter', color: '#c08a55', home: 'volcanic_island',
    portrait: 'portraits/ayan.svg',
    greeting: { id: 'ayan_hello', speaker: 'ayan', kk: 'Аралымызға қош келдің!', ru: 'Добро пожаловать на наш остров!' },
  },
  {
    id: 'mira', name: { kk: 'Мира кәмшат', ru: 'Выдра Мира' }, species: 'otter', color: '#a16b4c', home: 'fishing_village',
    portrait: 'portraits/mira.svg',
    greeting: { id: 'mira_hello', speaker: 'mira', kk: 'Ауылымызға қош келдің!', ru: 'Добро пожаловать в нашу деревню!' },
  },
  {
    id: 'keeper', name: { kk: 'Шамшырақшы Самат', ru: 'Смотритель Самат' }, species: 'human', color: '#f2bd8b', home: 'lighthouse',
    portrait: 'portraits/keeper.svg',
    greeting: { id: 'keeper_hello', speaker: 'keeper', kk: 'Қош келдің, капитан!', ru: 'Добро пожаловать, капитан!' },
  },
  {
    id: 'aisha', name: { kk: 'Айша панда', ru: 'Панда Айша' }, species: 'panda', color: '#f8f5e9', home: 'bamboo',
    portrait: 'portraits/aisha.svg',
    greeting: { id: 'aisha_hello', speaker: 'aisha', kk: 'Сәлем, капитан!', ru: 'Привет, капитан!' },
  },
  {
    id: 'tomi', name: { kk: 'Томи тасбақа', ru: 'Черепашка Томи' }, species: 'turtle', color: '#91bd62', home: 'turtle_beach',
    portrait: 'portraits/tomi.svg',
    greeting: { id: 'tomi_hello', speaker: 'tomi', kk: 'Жағажайға қош келдің!', ru: 'Добро пожаловать на пляж!' },
  },
  {
    id: 'akzhan', name: { kk: 'Ақжан', ru: 'Ақжан' }, species: 'rabbit', color: '#ffffff', home: 'carrot', model: 'models/characters/akzhan.glb',
    greeting: { id: 'akzhan_hello', speaker: 'akzhan', kk: 'Сәлем, капитан!', ru: 'Привет, капитан!' },
  },
  {
    id: 'akzhan_granny', name: { kk: 'Ақжанның әжесі', ru: 'Бабушка Ақжан' }, species: 'rabbit', color: '#e9e2d6', home: 'banana', model: 'models/characters/akzhan.glb',
    greeting: { id: 'granny_hello', speaker: 'granny', kk: 'Қош келдің, балапаным!', ru: 'Добро пожаловать, мой хороший!' },
  },
  {
    id: 'maimyl', name: { kk: 'Маймыл Мақсат', ru: 'Обезьянка Максат' }, species: 'monkey', color: '#a8703f', home: 'banana', model: 'models/characters/maksat.glb',
    greeting: { id: 'maimyl_hello', speaker: 'maimyl', kk: 'Ура, қайық келді!', ru: 'Ура, лодка приплыла!' },
  },
  {
    id: 'sheber', name: { kk: 'Шебер ата', ru: 'Шебер-ата' }, species: 'human', color: '#4a6fb3', home: 'home',
    model: 'models/characters/sheber.glb',
    greeting: { id: 'sheber_hello', speaker: 'sheber', kk: 'Кел, балам, қайығыңды көрейін!', ru: 'Заходи, сынок, посмотрим твою лодку!' },
  },
  {
    id: 'tapqyr', name: { kk: 'Тапқыр', ru: 'Енотик Тапқыр' }, species: 'raccoon', color: '#9aa0a8', home: 'home',
    model: 'models/characters/raccoon.glb',
    greeting: { id: 'tapqyr_hello', speaker: 'tapqyr', kk: 'Сәлем! Мен Шебер атаның көмекшісімін!', ru: 'Привет! Я помощник Шебер-аты!' },
  },
  {
    id: 'pogo', name: { kk: 'Пого пингвин', ru: 'Пингвин Пого' }, species: 'penguin', color: '#2f3b52', home: 'penguin_bay',
    portrait: 'portraits/pogo.svg',
    greeting: { id: 'pogo_hello', speaker: 'pogo', kk: 'Сәлем! Бізде қар да, мұз да көп!', ru: 'Привет! У нас много снега и льда!' },
  },
  {
    id: 'umka', name: { kk: 'Умка ақ аю', ru: 'Медведица Умка' }, species: 'polar_bear', color: '#f4f1ea', home: 'polar_island',
    portrait: 'portraits/umka.svg',
    greeting: { id: 'umka_hello', speaker: 'umka', kk: 'Қош келдің! Мұнда жылы шай бар.', ru: 'Добро пожаловать! У нас есть тёплый чай.' },
  },
  {
    id: 'bobo', name: { kk: 'Бобо аю баласы', ru: 'Медвежонок Бобо' }, species: 'polar_bear', color: '#fbf8f1', home: 'penguin_bay',
    portrait: 'portraits/bobo.svg',
    greeting: { id: 'bobo_hello', speaker: 'bobo', kk: 'Мен үйге барғым келеді!', ru: 'Я хочу домой!' },
  },
];
