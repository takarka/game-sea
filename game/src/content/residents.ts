import type { ResidentDef } from './types';

/**
 * Islanders. Add a new animal here (and, when the model is ready, put its GLB into
 * public/models/characters/ and set `model`). Missions refer to residents by id.
 */
export const RESIDENTS: ResidentDef[] = [
  {
    id: 'akzhan', name: { kk: 'Ақжан', ru: 'Ақжан' }, species: 'rabbit', color: '#ffffff', home: 'carrot',
    greeting: { id: 'akzhan_hello', speaker: 'akzhan', kk: 'Сәлем, капитан!', ru: 'Привет, капитан!' },
  },
  {
    id: 'akzhan_granny', name: { kk: 'Ақжанның әжесі', ru: 'Бабушка Ақжан' }, species: 'rabbit', color: '#e9e2d6', home: 'banana',
    greeting: { id: 'granny_hello', speaker: 'granny', kk: 'Қош келдің, балапаным!', ru: 'Добро пожаловать, мой хороший!' },
  },
  {
    id: 'maimyl', name: { kk: 'Маймыл Мақсат', ru: 'Обезьянка Максат' }, species: 'monkey', color: '#a8703f', home: 'banana',
    greeting: { id: 'maimyl_hello', speaker: 'maimyl', kk: 'Ура, қайық келді!', ru: 'Ура, лодка приплыла!' },
  },
  {
    id: 'sheber', name: { kk: 'Шебер ата', ru: 'Шебер-ата' }, species: 'human', color: '#4a6fb3', home: 'home',
    model: undefined,
    greeting: { id: 'sheber_hello', speaker: 'sheber', kk: 'Кел, балам, қайығыңды көрейін!', ru: 'Заходи, сынок, посмотрим твою лодку!' },
  },
];
