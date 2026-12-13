import { namespaces } from '@kvnann/gastroflow-i18n';
import { describe, expect, test } from 'vitest';
import {
  appResources,
  currentLocale,
  i18n,
  initI18n,
  initialLocale,
  resetToDeviceLocale,
  setLocale,
} from './i18n';

test.each([
  [['tr-TR'], 'de'],
  [['fr-FR', 'en-US'], 'de'],
  [['en-GB'], 'en'],
  [[], 'de'],
])('%j → %s', (tags, expected) => {
  expect(initialLocale(tags.map((languageTag) => ({ languageTag })))).toBe(expected);
});

function flatten(value: unknown, prefix = ''): Record<string, string> {
  if (typeof value === 'string') return { [prefix]: value };
  if (typeof value !== 'object' || value === null) {
    throw new Error(`Unexpected non-string value at ${prefix}`);
  }
  return Object.entries(value).reduce<Record<string, string>>(
    (acc, [key, child]) => ({ ...acc, ...flatten(child, prefix ? `${prefix}.${key}` : key) }),
    {},
  );
}

const placeholders = (text: string): string[] =>
  [...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1] ?? '').sort();

describe('app namespace', () => {
  const de = flatten(appResources.de.app);
  const en = flatten(appResources.en.app);

  test('does not shadow a shared namespace', () => {
    expect(namespaces as readonly string[]).not.toContain('app');
  });

  test('de and en have identical key sets', () => {
    expect(Object.keys(de).sort()).toEqual(Object.keys(en).sort());
  });

  test('placeholders match between languages', () => {
    for (const [key, text] of Object.entries(de)) {
      expect(placeholders(en[key] ?? ''), key).toEqual(placeholders(text));
    }
  });

  test('no translation is empty', () => {
    for (const [key, text] of [...Object.entries(de), ...Object.entries(en)]) {
      expect(text.trim(), key).not.toBe('');
    }
  });
});

describe('language switching', () => {
  test('initialises with shared and app namespaces and switches language', async () => {
    await initI18n('en');
    expect(i18n.t('common:retry')).toBe('Try again');
    expect(i18n.t('app:reconnecting')).toBe(appResources.en.app.reconnecting);
    await setLocale('de');
    expect(i18n.t('common:retry')).toBe('Erneut versuchen');
    expect(i18n.t('app:reconnecting')).toBe(appResources.de.app.reconnecting);
  });

  test('initI18n on an initialised instance only switches language', async () => {
    await initI18n('en');
    expect(i18n.language).toBe('en');
  });
});

describe('device language after sign-out', () => {
  test('falls back from the profile language to the device language', async () => {
    await initI18n('en');
    await setLocale('de');
    await resetToDeviceLocale([{ languageTag: 'en-GB' }]);
    expect(i18n.language).toBe('en');
  });

  test('a registration after the reset carries the device language, not the previous profile', async () => {
    await initI18n('en');
    await setLocale('de');
    expect(currentLocale()).toBe('de');
    await resetToDeviceLocale([{ languageTag: 'en-US' }]);
    expect(currentLocale()).toBe('en');
  });
});
