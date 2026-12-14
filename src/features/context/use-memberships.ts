import { endpoints } from '@kvnann/gastroflow-contracts';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

/** The signed-in user's businesses and stores; a user-level resource, so the key starts with `me`. */
export const membershipsQuery = queryOptions({
  queryKey: ['me', 'memberships'],
  queryFn: () => api.call(endpoints.me.memberships),
  staleTime: 30_000,
});

export function useMemberships(enabled = true) {
  return useQuery({ ...membershipsQuery, enabled });
}
