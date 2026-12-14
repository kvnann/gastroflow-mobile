import { isoWeekday, minutesOfDay, addDays } from '@kvnann/gastroflow-domain';
import type { Locale } from '@kvnann/gastroflow-i18n';
import { i18n } from '@/lib/i18n';

/** Elapsed minutes of a shift; the instants already carry the store's daylight saving changes. */
export function shiftMinutes(shift: { startsAt: string; endsAt: string }): number {
  return Math.round((Date.parse(shift.endsAt) - Date.parse(shift.startsAt)) / 60_000);
}

/** Duration as hours with the locale's decimals, e.g. `7,5 h`. */
export function formatHours(minutes: number, locale: Locale): string {
  return i18n.getFixedT(locale)('app:hours', { value: minutes / 60 });
}

/** `22:00–06:00 (+1)`: the marker shows that the end falls on the next day. */
export function formatShiftTimes(shift: { startTime: string; endTime: string }): string {
  const nextDay = minutesOfDay(shift.endTime) <= minutesOfDay(shift.startTime);
  return `${shift.startTime}–${shift.endTime}${nextDay ? ' (+1)' : ''}`;
}

function dayParts(date: string): { day: number; month: number } {
  const [, month = '', day = ''] = date.split('-');
  return { day: Number(day), month: Number(month) };
}

/** Day and month without weekday, e.g. `15.12.`. */
export function formatShortDate(date: string, locale: Locale): string {
  return i18n.getFixedT(locale)('app:day.short', dayParts(date));
}

/** "Today", "Tomorrow" or weekday and date such as `Di., 15.12.`; `today` is the store's own day. */
export function formatDayHeading(date: string, locale: Locale, today: string): string {
  const t = i18n.getFixedT(locale);
  if (date === today) return t('shifts:myShifts.today');
  if (date === addDays(today, 1)) return t('app:day.tomorrow');
  return t('app:day.format', {
    weekday: t(`scheduling:weekdaysShort.${String(isoWeekday(date))}`),
    ...dayParts(date),
  });
}
