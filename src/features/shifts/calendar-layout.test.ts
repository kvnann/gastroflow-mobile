import { describe, expect, test } from 'vitest';
import {
  daySnapOffsets,
  emptyDayLabel,
  isWeekPublished,
  personColorIndex,
  shiftsByDay,
} from './calendar-layout';

const shift = (id: string, date: string, startTime: string, endTime: string) => ({
  id,
  date,
  startTime,
  endTime,
});

describe('shiftsByDay', () => {
  test('gives every day of the week its shifts, earliest first', () => {
    const days = shiftsByDay('2026-12-14', [
      shift('late', '2026-12-14', '15:00', '23:00'),
      shift('early', '2026-12-14', '08:00', '16:00'),
      shift('long', '2026-12-14', '08:00', '20:00'),
      shift('wed', '2026-12-16', '10:00', '18:00'),
    ]);
    expect(days.map((day) => day.date)).toEqual([
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-19',
      '2026-12-20',
    ]);
    expect(days[0]?.shifts.map((s) => s.id)).toEqual(['long', 'early', 'late']);
    expect(days[1]?.shifts).toEqual([]);
    expect(days[2]?.shifts.map((s) => s.id)).toEqual(['wed']);
  });
});

describe('personColorIndex', () => {
  test('is the same for the same person every time', () => {
    const id = '0192f0a4-7c1e-7d3a-9b2f-1a2b3c4d5e6f';
    expect(personColorIndex(id, 8)).toBe(personColorIndex(id, 8));
  });

  test('stays inside the palette', () => {
    const ids = Array.from({ length: 50 }, (_, i) => `member-${String(i)}`);
    for (const id of ids) {
      const index = personColorIndex(id, 8);
      expect(index).toBeGreaterThanOrEqual(0);
      expect(index).toBeLessThan(8);
    }
  });

  test('spreads people over the palette', () => {
    const ids = Array.from({ length: 50 }, (_, i) => `member-${String(i)}`);
    expect(new Set(ids.map((id) => personColorIndex(id, 8))).size).toBeGreaterThan(5);
  });
});

describe('isWeekPublished', () => {
  const plan = (weekStart: string, status: 'draft' | 'published') => ({ weekStart, status });
  test('only a published plan of that very week counts', () => {
    expect(isWeekPublished([plan('2026-12-14', 'published')], '2026-12-14')).toBe(true);
    expect(isWeekPublished([plan('2026-12-14', 'draft')], '2026-12-14')).toBe(false);
    expect(isWeekPublished([plan('2026-12-07', 'published')], '2026-12-14')).toBe(false);
    expect(isWeekPublished([], '2026-12-14')).toBe(false);
  });
});

describe('emptyDayLabel', () => {
  test('a coming day of an unpublished week is not published yet', () => {
    expect(emptyDayLabel('2026-12-20', '2026-12-14', false)).toBe('notPublished');
    expect(emptyDayLabel('2026-12-14', '2026-12-14', false)).toBe('notPublished');
  });

  test('published weeks and past days are simply free', () => {
    expect(emptyDayLabel('2026-12-20', '2026-12-14', true)).toBe('noWork');
    expect(emptyDayLabel('2026-12-13', '2026-12-14', false)).toBe('noWork');
  });
});

describe('daySnapOffsets', () => {
  test('stops at every day start and at the very end, so the last day stays reachable', () => {
    // 7 columns of 100 plus 8 padding each side in a 300 wide view: the end is at 416.
    expect(daySnapOffsets(100, 8, 300)).toEqual([0, 100, 200, 300, 400, 416]);
  });

  test('no snapping when the whole week fits', () => {
    expect(daySnapOffsets(50, 8, 400)).toBeUndefined();
  });
});
