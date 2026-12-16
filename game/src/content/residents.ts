import type { ResidentDef } from './types';

/**
 * Islanders. Add a new animal here (and, when the model is ready, put its GLB into
 * public/models/characters/ and set `model`;
 * models are built by art/blender/characters.py). Missions refer to residents by id.
 */
export const RESIDENTS: ResidentDef[] = [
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
];
