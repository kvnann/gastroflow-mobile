import { describe, expect, test } from 'vitest';
import { myShiftsRange } from './my-shifts-range';

describe('myShiftsRange', () => {
  test('a single day covers its own week', () => {
    expect(myShiftsRange('2026-12-16', '2026-12-16')).toEqual({
      weekStarts: ['2026-12-14'],
      from: '2026-12-14',
      to: '2026-12-20',
      clamped: false,
    });
  });

  test('several weeks start on the Monday of the first and end on the Sunday of the last', () => {
    expect(myShiftsRange('2026-12-16', '2027-01-05')).toEqual({
      weekStarts: ['2026-12-14', '2026-12-21', '2026-12-28', '2027-01-04'],
      from: '2026-12-14',
      to: '2027-01-10',
      clamped: false,
    });
  });

  test('a to before the from counts as the from', () => {
    expect(myShiftsRange('2026-12-16', '2026-12-01')).toEqual({
      weekStarts: ['2026-12-14'],
      from: '2026-12-14',
      to: '2026-12-20',
      clamped: false,
    });
  });

  test('exactly thirteen weeks are not clamped', () => {
    const range = myShiftsRange('2026-12-14', '2027-03-14');
    expect(range.weekStarts).toHaveLength(13);
    expect(range.to).toBe('2027-03-14');
    expect(range.clamped).toBe(false);
  });

  test('more than thirteen weeks are cut to the first thirteen', () => {
    const range = myShiftsRange('2026-12-14', '2027-03-15');
    expect(range.weekStarts).toHaveLength(13);
    expect(range.weekStarts.at(-1)).toBe('2027-03-08');
    expect(range.to).toBe('2027-03-14');
    expect(range.clamped).toBe(true);
  });

  test('a range across the year boundary keeps the weeks in order', () => {
    expect(myShiftsRange('2026-12-31', '2027-01-05')).toEqual({
      weekStarts: ['2026-12-28', '2027-01-04'],
      from: '2026-12-28',
      to: '2027-01-10',
      clamped: false,
    });
  });
});
