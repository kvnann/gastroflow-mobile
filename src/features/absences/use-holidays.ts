import { endpoints, type PublicHoliday, type Region } from '@kvnann/gastroflow-contracts';
import { queryOptions, useQueries } from '@tanstack/react-query';
import { api } from '@/lib/api';

/** Public holidays of a region and year; they never change within a year, so they stay fresh for a day. */
export function publicHolidaysQuery(region: Region, year: number) {
  return queryOptions({
    queryKey: ['public-holidays', region, year],
    queryFn: () => api.call(endpoints.publicHolidays.list, { query: { region, year } }),
    staleTime: 24 * 60 * 60_000,
  });
}

/**
 * Holidays of the region over the years that `from`..`to` touch, sorted by date; `ready` is false
 * until every year has loaded, so a preview never counts a holiday as a working day.
 */
export function useHolidays(
  region: Region | undefined,
  from: string,
  to: string,
): { holidays: PublicHoliday[]; ready: boolean } {
  const first = Number(from.slice(0, 4));
  const last = Number(to.slice(0, 4));
  const years = Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => first + i);
  const results = useQueries({
    queries: years.map((year) => ({
      ...publicHolidaysQuery(region ?? 'DE-BE', year),
      enabled: region !== undefined,
    })),
  });
  const ready = region !== undefined && results.every((result) => result.isSuccess);
  const holidays = ready
    ? results.flatMap((result) => result.data).sort((a, b) => a.date.localeCompare(b.date))
    : [];
  return { holidays, ready };
}
