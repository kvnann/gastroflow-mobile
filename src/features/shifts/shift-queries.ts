import { endpoints } from '@kvnann/gastroflow-contracts';
import { queryOptions } from '@tanstack/react-query';
import { api } from '@/lib/api';

export interface DateRange {
  from: string;
  to: string;
}

/** The signed-in member's published shifts in the business, across its stores. */
export function myShiftsQuery(businessId: string, range: DateRange) {
  return queryOptions({
    queryKey: [businessId, 'me', 'shifts', range],
    queryFn: () => api.call(endpoints.me.shifts, { params: { businessId }, query: range }),
  });
}

/** The store's plan for a date range; workers receive published plans only. */
export function planRangeQuery(businessId: string, storeId: string, range: DateRange) {
  return queryOptions({
    queryKey: [businessId, storeId, 'shifts', range],
    queryFn: () =>
      api.call(endpoints.shifts.range, { params: { businessId, storeId }, query: range }),
  });
}

export function shiftQuery(businessId: string, storeId: string, shiftId: string) {
  return queryOptions({
    queryKey: [businessId, storeId, 'shifts', shiftId],
    queryFn: () => api.call(endpoints.shifts.get, { params: { businessId, storeId, shiftId } }),
    retry: false,
  });
}

/** Same key as the web, so the store's zone is shared between screens. */
export function storeQuery(businessId: string, storeId: string) {
  return queryOptions({
    queryKey: [businessId, 'stores', storeId],
    queryFn: () => api.call(endpoints.stores.get, { params: { businessId, storeId } }),
    staleTime: 5 * 60_000,
  });
}
