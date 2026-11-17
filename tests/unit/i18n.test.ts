import { createInstance } from 'i18next';
import { describe, expect, it } from 'vitest';
import i18n, { resources } from '../../src/shared/i18n/index';
import { supportedLanguages } from '../../src/constants/preferences';

function leafEntries(value: unknown, prefix = ''): Array<[string, string]> {
  if (typeof value === 'string') return [[prefix, value]];
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([key, child]) =>
    leafEntries(child, prefix ? `${prefix}.${key}` : key),
  );
}

describe('complete localized shell and authentication', () => {
  it('offers the four required languages with English as the fallback', () => {
    expect([...supportedLanguages].sort()).toEqual(['de', 'en', 'es', 'ru']);
    expect(i18n.options.fallbackLng).toContain('en');
  });

  it.each(['de', 'es', 'ru'] as const)(
    '%s has all English keys and interpolation placeholders',
    (locale) => {
      const english = new Map(leafEntries(resources.en));
      const translated = new Map(leafEntries(resources[locale]));
      expect([...translated.keys()].sort()).toEqual([...english.keys()].sort());
      for (const [key, text] of english) {
        const localized = translated.get(key);
        expect(localized?.trim(), `${locale}:${key}`).toBeTruthy();
        const variables = (value: string) =>
          [...value.matchAll(/\{\{\s*([^}]+?)\s*\}\}/g)].map((match) => match[1]).sort();
        expect(variables(localized ?? ''), `${locale}:${key}`).toEqual(variables(text));
      }
    },
  );

  it.each(['en', 'de', 'es', 'ru'] as const)(
    'resolves authentication text in %s without fallback masking',
    async (locale) => {
      const instance = createInstance();
      await instance.init({
        lng: locale,
        fallbackLng: false,
        resources,
        ns: ['common', 'auth', 'validation'],
        interpolation: { escapeValue: false },
      });
      const translated = instance.t('auth:login.title');
      expect(translated).not.toBe('login.title');
      expect(translated.trim()).not.toBe('');
      expect(instance.exists('auth:login.title', { lng: locale, fallbackLng: false })).toBe(true);
    },
  );
});
