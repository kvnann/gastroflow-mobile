import {
  endpoints,
  type AvailabilityResponse,
  type SubmitAvailabilityRequest,
} from '@kvnann/gastroflow-contracts';
import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

/** The signed-in member's availability requests across the business, open and closed. */
export function myAvailabilityRequestsQuery(businessId: string) {
  return queryOptions({
    queryKey: [businessId, 'me', 'availability-requests'],
    queryFn: () => api.call(endpoints.me.availabilityRequests, { params: { businessId } }),
  });
}

/** Saves the person's form; a rejected submit also refetches, because the request may have closed or changed. */
export function useSubmitAvailability(businessId: string, storeId: string, requestId: string) {
  const queryClient = useQueryClient();
  return useMutation<AvailabilityResponse, Error, SubmitAvailabilityRequest>({
    mutationFn: (body) =>
      api.call(endpoints.me.submitAvailability, {
        params: { businessId, storeId, requestId },
        body,
      }),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: [businessId, 'me', 'availability-requests'] }),
  });
}
