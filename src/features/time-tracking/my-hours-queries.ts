import { endpoints } from '@kvnann/gastroflow-contracts';
import { monthRange } from '@kvnann/gastroflow-domain';
import { queryOptions } from '@tanstack/react-query';
import { api } from '@/lib/api';

/** The signed-in member's own entries of a month across the business's stores. */
export function myTimeEntriesQuery(businessId: string, month: string) {
  const range = monthRange(month);
  return queryOptions({
    // The key the web uses for the same data, so a correction there refreshes both.
    queryKey: [businessId, 'me', 'time-entries', range],
    queryFn: () => api.call(endpoints.me.timeEntries, { params: { businessId }, query: range }),
  });
}
