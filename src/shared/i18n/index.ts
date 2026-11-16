import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en';
import de from './locales/de';
import es from './locales/es';
import ru from './locales/ru';

export const supportedLanguages = ['en', 'de', 'es', 'ru'] as const;
export type Language = (typeof supportedLanguages)[number];
export const languageNames: Record<Language, string> = {
  en: 'English',
  de: 'Deutsch',
  es: 'Español',
  ru: 'Русский',
};
export const resources = { en, de, es, ru };
export const languageStorageKey = 'mtms.language';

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
  ns: ['common', 'auth', 'validation'],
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
