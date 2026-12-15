import { addDays } from '@kvnann/gastroflow-domain';

interface DatedShift {
  date: string;
  startTime: string;
  endTime: string;
}

const DAYS = 7;

function minuteOfDay(time: string): number {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

function lengthMinutes(shift: DatedShift): number {
  const start = minuteOfDay(shift.startTime);
  const end = minuteOfDay(shift.endTime);
  return end <= start ? end + 1440 - start : end - start;
}

/** The seven days from `weekStart`, each with its shifts by start time, longer ones first on ties. */
export function shiftsByDay<S extends DatedShift>(
  weekStart: string,
  shifts: readonly S[],
): { date: string; shifts: S[] }[] {
  return Array.from({ length: DAYS }, (_, i) => {
    const date = addDays(weekStart, i);
    return {
      date,
      shifts: shifts
        .filter((shift) => shift.date === date)
        .sort(
          (a, b) =>
            minuteOfDay(a.startTime) - minuteOfDay(b.startTime) ||
            lengthMinutes(b) - lengthMinutes(a),
        ),
    };
  });
}

/**
 * Index into a palette of `size` colours for a person, derived from their id so the same person
 * has the same colour on every day and every screen.
 */
export function personColorIndex(id: string, size: number): number {
  // FNV-1a: cheap, stable and spreads similar ids well.
  let hash = 0x811c9dc5;
  for (let i = 0; i < id.length; i += 1) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) % size;
}

/** Whether the week starting at `weekStart` has a published plan. */
export function isWeekPublished(
  plans: readonly { weekStart: string; status: 'draft' | 'published' }[],
  weekStart: string,
): boolean {
  return plans.some((plan) => plan.weekStart === weekStart && plan.status === 'published');
}

/** What a day without shifts says: still to be planned, or a free day. */
export function emptyDayLabel(
  date: string,
  today: string,
  weekPublished: boolean,
): 'notPublished' | 'noWork' {
  return !weekPublished && date >= today ? 'notPublished' : 'noWork';
}

/**
 * Scroll positions where a sideways-scrolling week comes to rest: the start of each day, and
 * the very end so the last day can be seen in full. `undefined` when the week fits.
 */
export function daySnapOffsets(
  column: number,
  padding: number,
  viewport: number,
): number[] | undefined {
  const end = column * 7 + padding * 2 - viewport;
  if (end <= 0) return undefined;
  const starts = Array.from({ length: 7 }, (_, day) => day * column).filter((x) => x < end);
  return [...starts, end];
}
