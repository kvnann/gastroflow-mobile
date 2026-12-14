import { shiftInterval } from '@kvnann/gastroflow-domain';
import { beforeAll, describe, expect, test } from 'vitest';
import { initI18n } from '@/lib/i18n';
import { formatDayHeading, formatHours, formatShiftTimes, shiftMinutes } from './format';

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
