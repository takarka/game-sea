import type { Phrase } from './types';

/**
 * What Шебер-ата says in the workshop. Each phrase has an id for the voice file
 * public/voice/<lang>/<id>.mp3 (see docs/ARCHITECTURE.md).
 */
export const WORKSHOP_PHRASES = {
  welcome: { id: 'ws_welcome', speaker: 'sheber', kk: 'Кел, капитан! Қай қайықты таңдаймыз?', ru: 'Заходи, капитан! Какую лодку выберем?' },
  bought: { id: 'ws_bought', speaker: 'sheber', kk: 'Мінекей, жаңа қайығың дайын! Сәтті жүзу!', ru: 'Вот и новая лодка готова! Счастливого плавания!' },
  notEnough: { id: 'ws_not_enough', speaker: 'sheber', kk: 'Бақалшақ жетпейді. Тапсырма орындап, жинап көр!', ru: 'Ракушек пока не хватает. Выполни задания и накопи!' },
  needLevel: { id: 'ws_need_level', speaker: 'sheber', kk: 'Әлі ертерек! Жұлдыз жинап, деңгейіңді өсір.', ru: 'Ещё рано! Собери звёзды и вырасти до нового уровня.' },
  chosen: { id: 'ws_chosen', speaker: 'sheber', kk: 'Жақсы таңдау! Қайықты суға түсірдім.', ru: 'Хороший выбор! Спускаю лодку на воду.' },
} satisfies Record<string, Phrase>;
