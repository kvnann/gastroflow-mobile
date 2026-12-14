import { describe, expect, test } from 'vitest';
import { groupByDay } from './group-by-day';

function s(date: string, startsAt: string) {
  return { date, startsAt };
}

describe('groupByDay', () => {
  test('groups by store-local date, not device date', () => {
    const groups = groupByDay([
      s('2026-12-15', '2026-12-14T23:30:00Z'),
      s('2026-12-14', '2026-12-14T08:00:00Z'),
    ]);
    expect(groups.map((g) => g.date)).toEqual(['2026-12-14', '2026-12-15']);
  });

  test('orders the shifts of a day by start', () => {
    const late = s('2026-12-14', '2026-12-14T16:00:00Z');
    const early = s('2026-12-14', '2026-12-14T08:00:00Z');
    expect(groupByDay([late, early])[0]?.items).toEqual([early, late]);
  });

  test('returns nothing for no shifts', () => {
    expect(groupByDay([])).toEqual([]);
  });
});
