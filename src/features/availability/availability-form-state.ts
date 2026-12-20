import {
  availabilityDaySchema,
  type AvailabilityDay,
  type AvailabilityRange,
  type SubmitAvailabilityRequest,
} from '@kvnann/gastroflow-contracts';
import { addDays, daysBetween } from '@kvnann/gastroflow-domain';

const DAYS_PER_WEEK = 7;
const MAX_RANGES = 3;

export type DayKind = AvailabilityDay['kind'];

export type AddRangeResult =
  { ok: true; days: AvailabilityDay[] } | { ok: false; reason: 'max' | 'invalid' | 'overlap' };

/**
 * One entry per date of the period, in order. Dates without a saved answer start as available the
 * whole day, which the person then narrows down.
 */
export function initialDays(
  period: { from: string; to: string },
  saved: readonly AvailabilityDay[] | null,
): AvailabilityDay[] {
  const byDate = new Map((saved ?? []).map((day) => [day.date, day]));
  return Array.from({ length: daysBetween(period.from, period.to) + 1 }, (_, offset) => {
    const date = addDays(period.from, offset);
    return byDate.get(date) ?? { kind: 'available', date, ranges: [] };
  });
}

function replaceDay(
  days: readonly AvailabilityDay[],
  date: string,
  next: (day: AvailabilityDay) => AvailabilityDay,
): AvailabilityDay[] {
  return days.map((day) => (day.date === date ? next(day) : day));
}

/** Switches a day to another kind; ranges are dropped, as they only belong to "available". */
export function setKind(
  days: readonly AvailabilityDay[],
  date: string,
  kind: DayKind,
): AvailabilityDay[] {
  return replaceDay(days, date, () =>
    kind === 'available' ? { kind, date, ranges: [] } : { kind, date },
  );
}

/** Adds a time range to an available day; a day with no range is the whole day. */
export function addRange(
  days: readonly AvailabilityDay[],
  date: string,
  range: AvailabilityRange,
): AddRangeResult {
  const day = days.find((entry) => entry.date === date);
  if (day?.kind !== 'available') return { ok: false, reason: 'invalid' };
  if (day.ranges.length >= MAX_RANGES) return { ok: false, reason: 'max' };
  if (range.startTime === range.endTime) return { ok: false, reason: 'invalid' };
  const candidate = { ...day, ranges: [...day.ranges, range] };
  // The shared schema owns the overlap rule, so the form refuses exactly what the server would.
  if (!availabilityDaySchema.safeParse(candidate).success) return { ok: false, reason: 'overlap' };
  return { ok: true, days: replaceDay(days, date, () => candidate) };
}

export function removeRange(
  days: readonly AvailabilityDay[],
  date: string,
  index: number,
): AvailabilityDay[] {
  return replaceDay(days, date, (day) =>
    day.kind === 'available'
      ? { ...day, ranges: day.ranges.filter((_, position) => position !== index) }
      : day,
  );
}

/** The seven days of week `index` (0 is the first week of the period). */
export function weekOf(days: readonly AvailabilityDay[], index: number): AvailabilityDay[] {
  return days.slice(index * DAYS_PER_WEEK, (index + 1) * DAYS_PER_WEEK);
}

/** Copies week `index - 1` onto week `index` weekday by weekday; the first week has nothing to copy. */
export function copyPreviousWeek(
  days: readonly AvailabilityDay[],
  index: number,
): AvailabilityDay[] {
  if (index < 1) return [...days];
  return days.map((day, position) => {
    if (Math.floor(position / DAYS_PER_WEEK) !== index) return day;
    const source = days[position - DAYS_PER_WEEK];
    return source === undefined ? day : { ...source, date: day.date };
  });
}

/** The request body; `version` is sent only when the response already exists. */
export function toRequest(
  days: readonly AvailabilityDay[],
  note: string,
  version: number | undefined,
): SubmitAvailabilityRequest {
  const trimmed = note.trim();
  return {
    days: [...days],
    note: trimmed === '' ? null : trimmed,
    ...(version === undefined ? {} : { version }),
  };
}
