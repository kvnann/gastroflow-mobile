import type { TFunction } from 'i18next';
import type { HolidayEntry } from './vacation-preview';

/** A holiday's name and its day and month, e.g. "Karfreitag (03.04.)". */
export function formatHoliday(t: TFunction, holiday: HolidayEntry): string {
  const [, month = '', day = ''] = holiday.date.split('-');
  return `${t(`holidays:${holiday.key}`)} (${day}.${month}.)`;
}
