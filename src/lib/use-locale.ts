import { resolveLocale, type Locale } from '@kvnann/gastroflow-i18n';
import { useTranslation } from 'react-i18next';

/** The UI language as a supported locale; re-renders when the language changes. */
export function useLocale(): Locale {
  const { i18n } = useTranslation();
  return resolveLocale(i18n.language);
}
