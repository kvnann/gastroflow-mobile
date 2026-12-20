import type { Locale } from '@kvnann/gastroflow-i18n';

/** A vacation amount with the locale's decimal separator and day unit, e.g. "2,5 Tage". */
export function formatDays(days: number, locale: Locale): string {
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: 'day',
    unitDisplay: 'long',
    maximumFractionDigits: 1,
  }).format(days);
}
