import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en/index';
import de from './locales/de/index';
import es from './locales/es/index';
import ru from './locales/ru/index';

import { supportedLanguages, languageStorageKey } from '../../constants/preferences';
import type { Language } from '../../interfaces/preferences';
export const resources = { en, de, es, ru };

function initialLanguage(): Language {
  try {
    const stored = localStorage.getItem(languageStorageKey);
    return supportedLanguages.find((language) => language === stored) ?? 'en';
  } catch {
    return 'en';
  }
}

const i18n = createInstance();
void i18n.use(initReactI18next).init({
  resources,
  lng: initialLanguage(),
  fallbackLng: 'en',
  supportedLngs: [...supportedLanguages],
  defaultNS: 'common',
  ns: ['common', 'auth', 'validation', 'catalog', 'shipments', 'operations', 'users'],
  initAsync: false,
  interpolation: { escapeValue: false },
  returnNull: false,
});

function updateLanguage(language: string) {
  if (typeof document !== 'undefined') document.documentElement.lang = language;
  try {
    localStorage.setItem(languageStorageKey, language);
  } catch {
    /* Preferences are optional. */
  }
}
i18n.on('languageChanged', updateLanguage);
updateLanguage(i18n.language);
export { i18n };
export default i18n;
