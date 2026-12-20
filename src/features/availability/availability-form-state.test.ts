import { submitAvailabilityRequestSchema } from '@kvnann/gastroflow-contracts';
import { describe, expect, it } from 'vitest';
import {
  addRange,
  copyPreviousWeek,
  initialDays,
  removeRange,
  setKind,
  toRequest,
  weekOf,
} from './availability-form-state';

// Two whole weeks, Monday 2027-01-04 to Sunday 2027-01-17.
const period = { from: '2027-01-04', to: '2027-01-17' };

describe('initialDays', () => {
  it('lists every date of the period once, available the whole day', () => {
    const days = initialDays(period, null);
    expect(days).toHaveLength(14);
    expect(days[0]).toEqual({ kind: 'available', date: '2027-01-04', ranges: [] });
    expect(days[13]?.date).toBe('2027-01-17');
  });

  it('starts from the saved response where there is one', () => {
    const days = initialDays(period, [{ kind: 'vacation', date: '2027-01-05' }]);
    expect(days[1]).toEqual({ kind: 'vacation', date: '2027-01-05' });
    expect(days[0]?.kind).toBe('available');
  });
});

describe('toRequest', () => {
  it('sends every date once, whole days with no ranges, and passes the schema', () => {
    const request = toRequest(initialDays(period, null), '  ', 3);
    expect(request.days.map((d) => d.date)).toEqual(initialDays(period, null).map((d) => d.date));
    expect(request.days.every((d) => d.kind !== 'available' || d.ranges.length === 0)).toBe(true);
    expect(request.note).toBeNull();
    expect(request.version).toBe(3);
    expect(submitAvailabilityRequestSchema.safeParse(request).success).toBe(true);
  });

  it('keeps a trimmed note and leaves out the version of a first submit', () => {
    const request = toRequest(initialDays(period, null), ' Prüfung am Montag ', undefined);
    expect(request.note).toBe('Prüfung am Montag');
    expect('version' in request).toBe(false);
  });
});

describe('ranges', () => {
  const start = initialDays(period, null);
  const date = '2027-01-04';

  it('allows a range over midnight', () => {
    const result = addRange(start, date, { startTime: '22:00', endTime: '02:00' });
    expect(result.ok).toBe(true);
  });

  it('refuses overlapping ranges, equal times and a fourth range', () => {
    let days = start;
    const add = (startTime: string, endTime: string) => {
      const result = addRange(days, date, { startTime, endTime });
      if (result.ok) days = result.days;
      return result;
    };
    expect(add('08:00', '12:00').ok).toBe(true);
    expect(add('11:00', '14:00')).toEqual({ ok: false, reason: 'overlap' });
    expect(add('09:00', '09:00')).toEqual({ ok: false, reason: 'invalid' });
    expect(add('12:00', '14:00').ok).toBe(true);
    expect(add('16:00', '18:00').ok).toBe(true);
    expect(add('19:00', '20:00')).toEqual({ ok: false, reason: 'max' });
  });

  it('removes a range and turns a day back into a whole day', () => {
    const added = addRange(start, date, { startTime: '08:00', endTime: '12:00' });
    if (!added.ok) throw new Error('fixture');
    const removed = removeRange(added.days, date, 0);
    expect(removed[0]).toEqual({ kind: 'available', date, ranges: [] });
  });

  it('drops the ranges when the kind changes', () => {
    const added = addRange(start, date, { startTime: '08:00', endTime: '12:00' });
    if (!added.ok) throw new Error('fixture');
    const days = setKind(setKind(added.days, date, 'unavailable'), date, 'available');
    expect(days[0]).toEqual({ kind: 'available', date, ranges: [] });
  });
});

describe('weeks', () => {
  it('copies the previous week by weekday', () => {
    let days = setKind(initialDays(period, null), '2027-01-05', 'unavailable');
    const added = addRange(days, '2027-01-07', { startTime: '10:00', endTime: '16:00' });
    if (!added.ok) throw new Error('fixture');
    days = copyPreviousWeek(added.days, 1);
    expect(days[8]).toEqual({ kind: 'unavailable', date: '2027-01-12' });
    expect(days[10]).toEqual({
      kind: 'available',
      date: '2027-01-14',
      ranges: [{ startTime: '10:00', endTime: '16:00' }],
    });
    expect(days[0]).toEqual({ kind: 'available', date: '2027-01-04', ranges: [] });
  });

  it('keeps the input of other weeks while one is edited', () => {
    const first = setKind(initialDays(period, null), '2027-01-05', 'vacation');
    const second = setKind(first, '2027-01-12', 'unavailable');
    expect(weekOf(second, 0)[1]?.kind).toBe('vacation');
    expect(weekOf(second, 1)[1]?.kind).toBe('unavailable');
    expect(weekOf(second, 1)).toHaveLength(7);
  });

  it('refuses to copy before the first week', () => {
    const days = initialDays(period, null);
    expect(copyPreviousWeek(days, 0)).toEqual(days);
  });
});
