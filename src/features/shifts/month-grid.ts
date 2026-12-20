import { addDays, isoWeekday } from '@kvnann/gastroflow-domain';

/** Cells in the grid: six Monday-first weeks, enough for every month. */
export const GRID_CELLS = 42;

/** The month a calendar date belongs to, as `YYYY-MM`. */
export function monthOf(date: string): string {
  return date.slice(0, 7);
}

/** Days in a `YYYY-MM` month. */
export function daysInMonth(month: string): number {
  const [year = 0, index = 1] = month.split('-').map(Number);
  // Day 0 of the next month is the last day of this one; UTC keeps it off the local zone.
  return new Date(Date.UTC(year, index, 0)).getUTCDate();
}

/** A `YYYY-MM` month moved by `delta` months. */
export function addMonths(month: string, delta: number): string {
  const [year = 0, index = 1] = month.split('-').map(Number);
  const total = year * 12 + index - 1 + delta;
  const moved = `${String(Math.floor(total / 12)).padStart(4, '0')}-${String((total % 12) + 1).padStart(2, '0')}`;
  return moved;
}

/** Six Monday-first weeks covering the month; `null` for the days before and after it. */
export function monthGrid(month: string): (string | null)[] {
  const first = `${month}-01`;
  const lead = isoWeekday(first) - 1;
  const length = daysInMonth(month);
  return Array.from({ length: GRID_CELLS }, (_, cell) => {
    const day = cell - lead + 1;
    return day >= 1 && day <= length ? addDays(first, day - 1) : null;
  });
}
