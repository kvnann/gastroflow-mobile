import { defaultWorkingWeekdays } from '@kvnann/gastroflow-domain';
import { describe, expect, it } from 'vitest';
import {
  checkSickReport,
  contractOn,
  vacationPreview,
  workingWeekdaysOn,
} from './vacation-preview';

// Berlin 2026: Good Friday 3 April, Easter Monday 6 April.
const holidays = [
  { date: '2026-04-03', key: 'good_friday' as const },
  { date: '2026-04-06', key: 'easter_monday' as const },
];

describe('vacationPreview', () => {
  it('counts a Friday to Sunday worker on three days and names the holidays inside', () => {
    const preview = vacationPreview({
      from: '2026-03-30',
      to: '2026-04-10',
      workingWeekdays: [5, 6, 7],
      holidays,
    });
    expect(preview.days).toBe(3);
    expect(preview.holidaysInside.map((h) => h.key)).toEqual(['good_friday', 'easter_monday']);
  });

  it('counts a Monday to Friday worker on eight days', () => {
    expect(
      vacationPreview({
        from: '2026-03-30',
        to: '2026-04-10',
        workingWeekdays: [1, 2, 3, 4, 5],
        holidays,
      }).days,
    ).toBe(8);
  });

  it('shows nothing for an inverted range', () => {
    expect(
      vacationPreview({ from: '2026-04-10', to: '2026-04-01', workingWeekdays: [1], holidays })
        .days,
    ).toBe(0);
  });
});

describe('workingWeekdaysOn', () => {
  const contract = (validFrom: string, validTo: string | null, days: number, weekdays = null) =>
    ({ validFrom, validTo, workingDaysPerWeek: days, workingWeekdays: weekdays }) as never;

  it('uses the contract valid on the first day, or the first weekdays by count', () => {
    const contracts = [contract('2026-01-01', null, 3), contract('2025-01-01', '2025-12-31', 5)];
    expect(contractOn(contracts, '2026-03-30')).toBe(contracts[0]);
    expect(workingWeekdaysOn(contracts, '2026-03-30', '2026-04-10')).toEqual(
      defaultWorkingWeekdays(3),
    );
  });

  it('prefers the explicit weekdays and gives up without a contract', () => {
    expect(
      workingWeekdaysOn(
        [contract('2026-01-01', null, 3, [5, 6, 7] as never)],
        '2026-03-30',
        '2026-04-10',
      ),
    ).toEqual([5, 6, 7]);
    expect(workingWeekdaysOn([], '2026-03-30', '2026-04-10')).toBeNull();
  });

  it('gives no weekdays when the range spans two contracts', () => {
    const contracts = [contract('2026-04-01', null, 5), contract('2026-01-01', '2026-03-31', 3)];
    expect(workingWeekdaysOn(contracts, '2026-03-30', '2026-04-10')).toBeNull();
  });
});

describe('checkSickReport', () => {
  it('refuses a start before the store today and an inverted range', () => {
    expect(checkSickReport({ from: '2026-12-14', to: '2026-12-15', today: '2026-12-15' })).toBe(
      'START_IN_PAST',
    );
    expect(checkSickReport({ from: '2026-12-16', to: '2026-12-15', today: '2026-12-15' })).toBe(
      'RANGE',
    );
    expect(
      checkSickReport({ from: '2026-12-15', to: '2026-12-17', today: '2026-12-15' }),
    ).toBeNull();
  });
});
