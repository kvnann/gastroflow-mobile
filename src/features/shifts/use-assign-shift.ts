import { endpoints, type Shift } from '@kvnann/gastroflow-contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

/**
 * Changes who works a shift, or makes it open with `null`. Errors also refresh, because a
 * version conflict means the plan on screen is out of date.
 */
export function useAssignShift(businessId: string, storeId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ shift, memberId }: { shift: Shift; memberId: string | null }) =>
      api.call(endpoints.shifts.update, {
        params: { businessId, storeId, shiftId: shift.id },
        body: { assigneeMemberId: memberId, version: shift.version },
      }),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: [businessId, storeId, 'shifts'] });
      void queryClient.invalidateQueries({ queryKey: [businessId, storeId, 'open-shifts'] });
      void queryClient.invalidateQueries({ queryKey: [businessId, 'me', 'shifts'] });
    },
  });
}
