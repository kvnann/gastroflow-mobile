import { shiftInterval } from '@kvnann/gastroflow-domain';
import { beforeAll, describe, expect, test } from 'vitest';
import { initI18n } from '@/lib/i18n';
import {
  formatDayHeading,
  formatDayMonth,
  formatWeekRange,
  formatHours,
  formatListWhen,
  formatShiftTimes,
  shiftMinutes,
} from './format';

beforeAll(async () => {
  await initI18n('de');
});

describe('formatHours', () => {
  test.each([
    ['2026-03-28', '7 h'],
    ['2026-10-24', '9 h'],
  ])('night shift from %s lasts %s', (date, label) => {
    const interval = shiftInterval({ date, startTime: '22:00', endTime: '06:00' }, 'Europe/Berlin');
    expect(formatHours(interval?.minutes ?? 0, 'de')).toBe(label);
  });

  test('uses the locale decimal separator', () => {
    expect(formatHours(450, 'de')).toBe('7,5 h');
    expect(formatHours(450, 'en')).toBe('7.5 h');
  });
});

describe('shiftMinutes', () => {
  test('is the elapsed time between the instants, daylight saving included', () => {
    expect(
      shiftMinutes({ startsAt: '2026-03-28T21:00:00.000Z', endsAt: '2026-03-29T04:00:00.000Z' }),
    ).toBe(420);
  });
});

describe('formatShiftTimes', () => {
  test('shows the times of a day shift', () => {
    expect(formatShiftTimes({ startTime: '08:00', endTime: '16:30' })).toBe('08:00–16:30');
  });

  test('marks a shift that ends on the next day', () => {
    expect(formatShiftTimes({ startTime: '22:00', endTime: '06:00' })).toBe('22:00–06:00 (+1)');
  });
});

describe('formatDayHeading', () => {
  test('names today and tomorrow', () => {
    expect(formatDayHeading('2026-12-14', 'de', '2026-12-14')).toBe('Heute');
    expect(formatDayHeading('2026-12-15', 'de', '2026-12-14')).toBe('Morgen');
    expect(formatDayHeading('2026-12-15', 'en', '2026-12-14')).toBe('Tomorrow');
  });

  test('shows weekday and date for other days', () => {
    expect(formatDayHeading('2026-12-15', 'de', '2026-12-10')).toBe('Di., 15.12.');
    expect(formatDayHeading('2026-12-15', 'en', '2026-12-10')).toBe('Tue, 12/15');
  });
});

describe('formatListWhen', () => {
  test('today shows the word and the time', () => {
    expect(formatListWhen('2026-12-14', '13:15', 'en', '2026-12-14')).toBe('Today, 13:15');
    expect(formatListWhen('2026-12-14', '13:15', 'de', '2026-12-14')).toBe('Heute, 13:15');
  });

  test('other days show the short month and the day', () => {
    expect(formatListWhen('2026-12-12', '17:23', 'en', '2026-12-14')).toBe('Dec 12, 17:23');
    expect(formatListWhen('2027-01-05', '08:00', 'de', '2026-12-14')).toBe('5. Jan., 08:00');
  });
});

describe('formatDayMonth', () => {
  test('day before the short month', () => {
    expect(formatDayMonth('2026-12-14', 'en')).toBe('14 Dec');
    expect(formatDayMonth('2026-12-14', 'de')).toBe('14. Dez.');
  });
});

describe('formatWeekRange', () => {
  test('first and last day with weekday', () => {
    expect(formatWeekRange('2026-12-14', 'en')).toBe('Mo. 14 Dec – Su. 20 Dec');
    expect(formatWeekRange('2026-12-28', 'de')).toBe('Mo. 28. Dez. – So. 3. Jan.');
  });
});
