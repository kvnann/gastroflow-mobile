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

/** List row time label: `Today, 13:15` or `Dec 12, 17:23`; `today` is the store's own day. */
export function formatListWhen(date: string, time: string, locale: Locale, today: string): string {
  if (date === today) return `${i18n.getFixedT(locale)('shifts:myShifts.today')}, ${time}`;
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  // The date is already the store's day, so it is formatted in UTC to keep it unshifted.
  const label = new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(Date.UTC(year, month - 1, day));
  return `${label}, ${time}`;
}

/** Day and short month, e.g. `14 Dec` or `14. Dez.`. */
export function formatDayMonth(date: string, locale: Locale): string {
  const { day, month } = dayParts(date);
  // British English puts the day first, matching the German order.
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(Date.UTC(2000, month - 1, day));
}

/** A week's first and last day, e.g. `Mo. 14 Dec – Su. 20 Dec`. */
export function formatWeekRange(weekStart: string, locale: Locale): string {
  const t = i18n.getFixedT(locale);
  const day = (date: string): string =>
    `${t(`scheduling:weekdaysShort.${String(isoWeekday(date))}`).slice(0, 2)}. ${formatDayMonth(date, locale)}`;
  return `${day(weekStart)} – ${day(addDays(weekStart, 6))}`;
}
