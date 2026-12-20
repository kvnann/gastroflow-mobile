import type { Contract } from '@kvnann/gastroflow-contracts';
import {
  countVacationDays,
  defaultWorkingWeekdays,
  type PublicHolidayKey,
  type Weekday,
} from '@kvnann/gastroflow-domain';

export interface HolidayEntry {
  date: string;
  key: PublicHolidayKey;
}

/** Days a vacation would deduct, and every public holiday inside the range (counted or not). */
export function vacationPreview(input: {
  from: string;
  to: string;
  workingWeekdays: readonly Weekday[];
  holidays: readonly HolidayEntry[];
}): { days: number; holidaysInside: HolidayEntry[] } {
  if (input.from > input.to) return { days: 0, holidaysInside: [] };
  const holidaysInside = input.holidays.filter(
    (holiday) => holiday.date >= input.from && holiday.date <= input.to,
  );
  return {
    days: countVacationDays({
      from: input.from,
      to: input.to,
      workingWeekdays: input.workingWeekdays,
      holidays: new Set(holidaysInside.map((holiday) => holiday.date)),
    }),
    holidaysInside,
  };
}

/** The contract valid on `date`, or undefined when none covers it. */
export function contractOn(contracts: readonly Contract[], date: string): Contract | undefined {
  return contracts.find(
    (contract) =>
      contract.validFrom <= date && (contract.validTo === null || contract.validTo >= date),
  );
}

/** Contracted weekdays on `date`; null when no contract covers it, so no preview is shown. */
export function workingWeekdaysOn(
  contracts: readonly Contract[],
  date: string,
): readonly Weekday[] | null {
  const contract = contractOn(contracts, date);
  if (contract === undefined) return null;
  // The contract schema types weekdays as plain numbers; the API only sends 1 to 7.
  return (
    (contract.workingWeekdays as Weekday[] | null) ??
    defaultWorkingWeekdays(contract.workingDaysPerWeek)
  );
}

/** Why a sick report cannot be sent, or null; `today` is the store's own day. */
export function checkSickReport(input: {
  from: string;
  to: string;
  today: string;
}): 'START_IN_PAST' | 'RANGE' | null {
  if (input.from < input.today) return 'START_IN_PAST';
  return input.to < input.from ? 'RANGE' : null;
}
