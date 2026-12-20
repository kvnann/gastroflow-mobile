import { describe, expect, test } from 'vitest';
import { addMonths, daysInMonth, monthGrid, monthOf } from './month-grid';

test('monthOf keeps the year and month of a date', () => {
  expect(monthOf('2026-12-16')).toBe('2026-12');
});

test.each([
  ['2026-12', 31],
  ['2026-02', 28],
  ['2028-02', 29],
  ['2026-04', 30],
])('daysInMonth(%s) is %i', (month, days) => {
  expect(daysInMonth(month)).toBe(days);
});

test.each([
  ['2026-12', 1, '2027-01'],
  ['2026-01', -1, '2025-12'],
  ['2026-06', 12, '2027-06'],
])('addMonths(%s, %i) is %s', (month, delta, expected) => {
  expect(addMonths(month, delta)).toBe(expected);
});

describe('monthGrid', () => {
  test('starts on the Monday of the week holding the first day', () => {
    // 1 December 2026 is a Tuesday, so the grid opens with a blank Monday.
    expect(monthGrid('2026-12').slice(0, 8)).toEqual([
      null,
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
      '2026-12-07',
    ]);
  });

  test('has six weeks and covers the whole month', () => {
    const cells = monthGrid('2026-12');
    expect(cells).toHaveLength(42);
    expect(cells.filter((cell) => cell !== null)).toHaveLength(31);
    expect(cells[31]).toBe('2026-12-31');
    expect(cells.slice(32)).toEqual(Array.from({ length: 10 }, () => null));
  });

  test('a month starting on a Monday needs no leading days', () => {
    expect(monthGrid('2026-06').slice(0, 2)).toEqual(['2026-06-01', '2026-06-02']);
  });

  test('a month starting on a Sunday fills the first row', () => {
    // 1 November 2026 is a Sunday.
    expect(monthGrid('2026-11').slice(0, 8)).toEqual([
      null,
      null,
      null,
      null,
      null,
      null,
      '2026-11-01',
      '2026-11-02',
    ]);
  });
});
