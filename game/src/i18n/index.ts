import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import type { Lang, Text } from '../content/types';
import { kk } from './kk';
import { ru } from './ru';

/** Interface words. Content texts (islands, missions) live in the content files as {kk, ru}. */
i18n.use(initReactI18next).init({
  resources: { kk: { translation: kk }, ru: { translation: ru } },
  lng: 'kk',
  fallbackLng: 'ru',
  interpolation: { escapeValue: false },
});

export const tx = (t: Text, lang: Lang) => t[lang] || t.ru;
export default i18n;
