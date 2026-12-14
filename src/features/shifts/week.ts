import { addDays, isoWeekStart } from '@kvnann/gastroflow-domain';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** The Monday of the week a `week` search parameter names; anything unusable falls back to `fallback`'s week. */
export function resolveWeekStart(param: unknown, fallback: string): string {
  if (typeof param === 'string' && DATE.test(param) && !Number.isNaN(Date.parse(param))) {
    return isoWeekStart(param);
  }
  return isoWeekStart(fallback);
}

/** First and last day of the week starting on `weekStart`. */
export function weekRange(weekStart: string): { from: string; to: string } {
  return { from: weekStart, to: addDays(weekStart, 6) };
}
