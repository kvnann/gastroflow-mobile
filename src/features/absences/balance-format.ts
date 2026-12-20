import type { VacationBalance } from '@kvnann/gastroflow-contracts';
import type { Locale } from '@kvnann/gastroflow-i18n';
import type { TFunction } from 'i18next';
import { formatDays } from './days-format';

const ROWS = ['allowance', 'carriedOver', 'taken', 'planned', 'requested', 'remaining'] as const;

/** A calendar date as day.month.year in the locale, never shifted by the device zone. */
function formatDate(date: string, locale: Locale): string {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(Date.UTC(year, month - 1, day));
}

/** Labelled amounts of the balance card, plus the expiry of the carried-over days when there are any. */
export function balanceLines(
  balance: VacationBalance,
  t: TFunction,
  locale: Locale,
): {
  rows: { key: (typeof ROWS)[number]; label: string; value: string }[];
  carryOverNote: string | null;
} {
  return {
    rows: ROWS.map((key) => ({
      key,
      label: t(`absences:balance.${key}`),
      value: formatDays(balance[key], locale),
    })),
    carryOverNote:
      balance.carriedOver > 0 && balance.carryOverExpiresOn !== null
        ? t('absences:balance.carryOverExpires', {
            date: formatDate(balance.carryOverExpiresOn, locale),
          })
        : null,
  };
}
