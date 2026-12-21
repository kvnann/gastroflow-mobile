import type { MyTimeEntry } from '@kvnann/gastroflow-contracts';
import { localDateTime } from '@kvnann/gastroflow-domain';
import type { Locale } from '@kvnann/gastroflow-i18n';

export interface DayGroup {
  /** Local calendar day of the entries' start, in the store's zone. */
  date: string;
  entries: MyTimeEntry[];
  workedMinutes: number;
}

/**
 * Entries grouped by the day they started (a night session stays on its first day), newest day
 * first, entries of a day in start order.
 */
export function groupByDay(
  entries: readonly MyTimeEntry[],
  timeZoneOf: (storeId: string) => string,
): DayGroup[] {
  const days = new Map<string, DayGroup>();
  const ordered = [...entries].sort((a, b) => a.startAt.localeCompare(b.startAt));
  for (const entry of ordered) {
    const date = localDateTime(new Date(entry.startAt), timeZoneOf(entry.storeId)).date;
    const group = days.get(date) ?? { date, entries: [], workedMinutes: 0 };
    group.entries.push(entry);
    group.workedMinutes += entry.workedMinutes;
    days.set(date, group);
  }
  return [...days.values()].sort((a, b) => b.date.localeCompare(a.date));
}

export interface MonthSummary {
  workedMinutes: number;
  approvedUnplannedMinutes: number;
  pendingUnplannedMinutes: number;
}

export function monthSummary(entries: readonly MyTimeEntry[]): MonthSummary {
  return entries.reduce<MonthSummary>(
    (sum, entry) => ({
      workedMinutes: sum.workedMinutes + entry.workedMinutes,
      approvedUnplannedMinutes: sum.approvedUnplannedMinutes + entry.unplanned.approvedMinutes,
      pendingUnplannedMinutes: sum.pendingUnplannedMinutes + entry.unplanned.pendingMinutes,
    }),
    { workedMinutes: 0, approvedUnplannedMinutes: 0, pendingUnplannedMinutes: 0 },
  );
}

/** `7:30 h`; the locale sets the digits, the notation is the same in German and English. */
export function formatHours(minutes: number, locale: Locale): string {
  const pad = new Intl.NumberFormat(locale, { minimumIntegerDigits: 2, useGrouping: false });
  const whole = new Intl.NumberFormat(locale, { useGrouping: false });
  return `${whole.format(Math.floor(minutes / 60))}:${pad.format(minutes % 60)} h`;
}

/** The store is only worth naming when the month spans more than one. */
export function hasSeveralStores(entries: readonly MyTimeEntry[]): boolean {
  return new Set(entries.map((entry) => entry.storeId)).size > 1;
}

/** The month of `today` and the twelve before it as `YYYY-MM`, newest first. */
export function recentMonths(today: string, count = 13): string[] {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  return Array.from({ length: count }, (_, back) => {
    const index = year * 12 + (month - 1) - back;
    return `${String(Math.floor(index / 12)).padStart(4, '0')}-${String((index % 12) + 1).padStart(2, '0')}`;
  });
}

/** `08:02–16:10`, with `(+1)` when the end falls on the next day and `open` while the entry runs. */
export function formatEntryTimes(entry: MyTimeEntry, timeZone: string, open: string): string {
  const start = localDateTime(new Date(entry.startAt), timeZone);
  if (entry.endAt === null) return `${start.time}–${open}`;
  const end = localDateTime(new Date(entry.endAt), timeZone);
  return `${start.time}–${end.time}${end.date === start.date ? '' : ' (+1)'}`;
}
