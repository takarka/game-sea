import type { KidColor, Phrase, Text } from './types';

export interface PaintSwatch {
  id: KidColor;
  hex: string;
  name: Text;
}

/** 8 kid-friendly hull paint colours. */
export const BOAT_COLORS: PaintSwatch[] = [
  { id: 'red',    hex: '#e74c3c', name: { kk: 'Қызыл',      ru: 'Красный' } },
  { id: 'blue',   hex: '#2e86de', name: { kk: 'Көк',        ru: 'Синий' } },
  { id: 'yellow', hex: '#f4c542', name: { kk: 'Сары',       ru: 'Жёлтый' } },
  { id: 'green',  hex: '#2ecc71', name: { kk: 'Жасыл',      ru: 'Зелёный' } },
  { id: 'orange', hex: '#ff8a3d', name: { kk: 'Қызғылт сары', ru: 'Оранжевый' } },
  { id: 'purple', hex: '#9b59b6', name: { kk: 'Күлгін',     ru: 'Фиолетовый' } },
  { id: 'pink',   hex: '#ff6fa5', name: { kk: 'Алқызыл',    ru: 'Розовый' } },
  { id: 'white',  hex: '#f5f2eb', name: { kk: 'Ақ',         ru: 'Белый' } },
];

export const MAX_SPEED_UPGRADE = 3;
export const SPEED_UPGRADE_PRICES = [5, 10, 15] as const;

export const speedMultiplier = (level: number) => 1 + Math.max(0, Math.min(MAX_SPEED_UPGRADE, level)) * 0.15;

export const paintHex = (id: KidColor | null | undefined): string | null =>
  id ? (BOAT_COLORS.find((c) => c.id === id)?.hex ?? null) : null;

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
  painted: { id: 'ws_painted', speaker: 'sheber', kk: 'Ой, қандай әдемі түс! Қайық жарқырап тұр!', ru: 'Ой, какой красивый цвет! Лодка сияет!' },
  upgraded: { id: 'ws_upgraded', speaker: 'sheber', kk: 'Керемет! Енді қайығың бұрынғыдан да жылдам жүзеді!', ru: 'Отлично! Теперь твоя лодка поплывёт ещё быстрее!' },
  maxSpeed: { id: 'ws_max_speed', speaker: 'sheber', kk: 'Бұл ең жоғарғы жылдамдық! Жарайсың, капитан!', ru: 'Это самая быстрая настройка! Молодец, капитан!' },
  repairNails: { id: 'ws_repair_nails', speaker: 'sheber', kk: 'Шегелер босап қалыпты! Әр шегені балғамен қағып шық!', ru: 'Гвоздики разболтались! Постучи по каждому молотком!' },
  repairPatch: { id: 'ws_repair_patch', speaker: 'sheber', kk: 'Ой-ой, тесіктен су шашырап тұр! Жамауды басып жап!', ru: 'Ой-ой, из дырочки брызжет вода! Заклей заплаткой!' },
  repaired: { id: 'ws_repaired', speaker: 'sheber', kk: 'Тамаша! Қайық жаңа сияқты! Міне, саған бақалшақ!', ru: 'Замечательно! Лодка как новая! Вот тебе ракушки за помощь!' },
} satisfies Record<string, Phrase>;
