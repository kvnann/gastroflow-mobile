import {
  defaultLocale,
  namespaces,
  resolveLocale,
  resources,
  type Locale,
} from '@kvnann/gastroflow-i18n';
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import appDe from '@/locales/de/app.json';
import appEn from '@/locales/en/app.json';

/** Strings not yet in the shared package; they move there with its next release. */
export const appResources = { de: { app: appDe }, en: { app: appEn } } as const;

export const i18n = i18next.createInstance();

/**
 * Picks the app language from the device's preferred languages. Only the first entry counts:
 * a user who ranks an unsupported language first gets the default, not their second choice.
 */
export function initialLocale(deviceLocales: { languageTag: string }[]): Locale {
  return resolveLocale(deviceLocales[0]?.languageTag);
}

/**
 * Initialises i18next with the shared and app resources, or switches language when already
 * initialised. Resources are bundled, so init is synchronous and no screen renders untranslated.
 */
export async function initI18n(locale: Locale): Promise<void> {
  if (i18n.isInitialized) {
    await i18n.changeLanguage(locale);
    return;
  }
  await i18n.use(initReactI18next).init({
    resources: {
      de: { ...resources.de, ...appResources.de },
      en: { ...resources.en, ...appResources.en },
    },
    ns: [...namespaces, 'app'],
    defaultNS: 'common',
    lng: locale,
    fallbackLng: defaultLocale,
    initAsync: false,
    interpolation: { escapeValue: false },
  });
}

/** Switches the UI language, e.g. when the profile's language overrides the device's. */
export async function setLocale(locale: Locale): Promise<void> {
  await i18n.changeLanguage(locale);
}

/** Returns the UI language as a supported locale; what a new account is registered with. */
export function currentLocale(): Locale {
  return resolveLocale(i18n.language);
}

/** Restores the device language, e.g. after sign-out ended a profile-selected language. */
export async function resetToDeviceLocale(deviceLocales: { languageTag: string }[]): Promise<void> {
  await setLocale(initialLocale(deviceLocales));
}
