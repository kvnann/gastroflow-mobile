import { endpoints, type Absence, type RequestAbsence } from '@kvnann/gastroflow-contracts';
import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export function myAbsencesQuery(businessId: string, year: number) {
  return queryOptions({
    queryKey: [businessId, 'me', 'absences', { year }],
    queryFn: () => api.call(endpoints.me.absences, { params: { businessId }, query: { year } }),
  });
}

export function vacationBalanceQuery(businessId: string, year: number) {
  return queryOptions({
    queryKey: [businessId, 'me', 'vacation-balance', { year }],
    queryFn: () =>
      api.call(endpoints.me.vacationBalance, { params: { businessId }, query: { year } }),
  });
}

/** The person's own contracts; the working weekdays in them decide which days a vacation counts. */
export function myContractsQuery(businessId: string, memberId: string) {
  return queryOptions({
    queryKey: [businessId, 'members', memberId, 'contracts'],
    queryFn: () => api.call(endpoints.contracts.list, { params: { businessId, memberId } }),
  });
}

/** Both the list and the balance change with every request or withdrawal. */
function useRefreshAbsences(businessId: string): () => Promise<void> {
  const queryClient = useQueryClient();
  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: [businessId, 'me', 'absences'] }),
      queryClient.invalidateQueries({ queryKey: [businessId, 'me', 'vacation-balance'] }),
    ]);
  };
}

export function useRequestAbsence(businessId: string) {
  const refresh = useRefreshAbsences(businessId);
  return useMutation<Absence, Error, RequestAbsence>({
    mutationFn: (body) => api.call(endpoints.me.requestAbsence, { params: { businessId }, body }),
    onSettled: refresh,
  });
}

export function useWithdrawAbsence(businessId: string) {
  const refresh = useRefreshAbsences(businessId);
  return useMutation<Absence, Error, { absenceId: string; version: number }>({
    mutationFn: ({ absenceId, version }) =>
      api.call(endpoints.me.withdrawAbsence, {
        params: { businessId, absenceId },
        body: { version },
      }),
    onSettled: refresh,
  });
}
