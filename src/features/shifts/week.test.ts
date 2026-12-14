import { describe, expect, test } from 'vitest';
import { resolveWeekStart, weekRange } from './week';

describe('resolveWeekStart', () => {
  test('moves a date to the Monday of its week', () => {
    expect(resolveWeekStart('2026-12-17', '2026-01-01')).toBe('2026-12-14');
  });

  test.each([undefined, 'nope', ['2026-12-14'], '2026-13-45'])(
    'falls back to the current week for %j',
    (param) => {
      expect(resolveWeekStart(param, '2026-12-17')).toBe('2026-12-14');
    },
  );
});

test('weekRange covers seven days', () => {
  expect(weekRange('2026-12-14')).toEqual({ from: '2026-12-14', to: '2026-12-20' });
});
