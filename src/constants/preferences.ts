export const supportedLanguages = ['en', 'de', 'es', 'ru'] as const;

export const languageNames: Record<(typeof supportedLanguages)[number], string> = {
  en: 'English',
  de: 'Deutsch',
  es: 'Español',
  ru: 'Русский',
};
export const timeZoneOptions = [
  { value: 'UTC', label: 'UTC' },
  { value: 'Europe/Chisinau', label: 'chisinau' },
  { value: 'Europe/Berlin', label: 'berlin' },
  { value: 'Europe/Madrid', label: 'madrid' },
  { value: 'America/New_York', label: 'newYork' },
] as const;
export const timeZonePreferenceKey = 'mtms.timeZone';

export const languageStorageKey = 'mtms.language';
export const WORKSPACE_CLOCK_INTERVAL_MS = 60_000;
