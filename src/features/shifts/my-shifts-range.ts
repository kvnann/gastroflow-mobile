import { addDays, isoWeekStart } from '@kvnann/gastroflow-domain';

/** Most whole weeks one request may cover; the API accepts at most 92 days. */
export const MAX_WEEKS = 13;

export interface MyShiftsRange {
  /** Monday of every week in the window, in order. */
  weekStarts: string[];
  /** First day of the first week. */
  from: string;
  /** Last day of the last week. */
  to: string;
  /** Whether the chosen range was cut to `MAX_WEEKS`. */
  clamped: boolean;
}

/**
 * The whole ISO weeks covering `from` to `to`, both included, so weeks without shifts still
 * appear. A `to` before `from` counts as `from`.
 */
export function myShiftsRange(from: string, to: string): MyShiftsRange {
  const first = isoWeekStart(from);
  const lastWeek = isoWeekStart(to < from ? from : to);
  const weeks: string[] = [];
  for (let week = first; week <= lastWeek; week = addDays(week, 7)) weeks.push(week);
  const clamped = weeks.length > MAX_WEEKS;
  const weekStarts = clamped ? weeks.slice(0, MAX_WEEKS) : weeks;
  const end = weekStarts[weekStarts.length - 1] ?? first;
  return { weekStarts, from: first, to: addDays(end, 6), clamped };
}
