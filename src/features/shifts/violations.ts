import { timeOfMinutes, type LaborRuleCode, type LaborViolation } from '@kvnann/gastroflow-domain';
import type { Locale } from '@kvnann/gastroflow-i18n';
import type { TFunction } from 'i18next';

type Unit = 'hours' | 'clock' | 'count';

const units: Record<LaborRuleCode, Unit> = {
  MAX_DAILY_MINUTES: 'hours',
  REST_PERIOD: 'hours',
  BREAK_TOO_SHORT: 'hours',
  OVERLAP: 'count',
  MINOR_NIGHT: 'clock',
  MINOR_WEEKLY_MAX: 'hours',
  MINOR_MAX_DAYS: 'count',
  WEEKLY_AVERAGE: 'hours',
  SUNDAYS_FREE: 'count',
};

function formatValue(value: number | null, unit: Unit, locale: Locale): string {
  if (value === null) return '';
  if (unit === 'hours') {
    return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value / 60)} h`;
  }
  if (unit === 'clock') return timeOfMinutes(value);
  return String(value);
}

/** Translated text of a rule violation; `limit` and `actual` appear in the unit of their rule. */
export function formatViolation(t: TFunction, violation: LaborViolation, locale: Locale): string {
  const unit = units[violation.code];
  return t(`shifts:violations.${violation.code}`, {
    limit: formatValue(violation.limit, unit, locale),
    actual: formatValue(violation.actual, unit, locale),
  });
}
