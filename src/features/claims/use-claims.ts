import { endpoints, type ShiftClaim } from '@kvnann/gastroflow-contracts';
import { addDays } from '@kvnann/gastroflow-domain';
import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { DateRange } from '@/features/shifts/shift-queries';

/** Weeks of open shifts shown ahead. */
const OPEN_SHIFT_WEEKS = 4;

/** The open-shift window starting at the store's today; the hub and the screen share its cache. */
export function openShiftRange(today: string): DateRange {
  return { from: today, to: addDays(today, OPEN_SHIFT_WEEKS * 7 - 1) };
}

export type ClaimStatus = ShiftClaim['status'];

export function openShiftsQuery(businessId: string, storeId: string, range: DateRange) {
  return queryOptions({
    queryKey: [businessId, storeId, 'open-shifts', range],
    queryFn: () =>
      api.call(endpoints.openShifts.list, { params: { businessId, storeId }, query: range }),
  });
}

export function claimsQuery(businessId: string, storeId: string, status: ClaimStatus) {
  return queryOptions({
    queryKey: [businessId, storeId, 'shift-claims', { status }],
    queryFn: () =>
      api.call(endpoints.shiftClaims.list, { params: { businessId, storeId }, query: { status } }),
  });
}

/** Everything a claim or its decision can change: open shifts, claims, the plan and own shifts. */
function useInvalidateClaimed(businessId: string, storeId: string): () => void {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: [businessId, storeId, 'open-shifts'] });
    void queryClient.invalidateQueries({ queryKey: [businessId, storeId, 'shift-claims'] });
    void queryClient.invalidateQueries({ queryKey: [businessId, storeId, 'shifts'] });
    void queryClient.invalidateQueries({ queryKey: [businessId, 'me', 'shifts'] });
  };
}

/**
 * Claim and withdraw for the signed-in worker. Errors also refresh the lists, because a lost race
 * or changed rules mean the card on screen is out of date.
 */
export function useClaimActions(businessId: string, storeId: string) {
  const invalidate = useInvalidateClaimed(businessId, storeId);
  const claim = useMutation({
    mutationFn: (shiftId: string) =>
      api.call(endpoints.shiftClaims.create, { params: { businessId, storeId, shiftId } }),
    onSettled: invalidate,
  });
  const withdraw = useMutation({
    mutationFn: (claimId: string) =>
      api.call(endpoints.shiftClaims.withdraw, { params: { businessId, storeId, claimId } }),
    onSettled: invalidate,
  });
  return { claim, withdraw };
}

/** Approve and reject for managers with `shifts: edit`. */
export function useClaimDecisions(businessId: string, storeId: string) {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateClaimed(businessId, storeId);
  const settle = (claimId: string, failed: boolean): void => {
    if (!failed) {
      // The decided claim leaves the pending list at once; the refetch confirms it.
      queryClient.setQueryData<ShiftClaim[]>(
        claimsQuery(businessId, storeId, 'pending').queryKey,
        (claims) => claims?.filter((claim) => claim.id !== claimId),
      );
    }
    invalidate();
  };
  const approve = useMutation({
    mutationFn: (claimId: string) =>
      api.call(endpoints.shiftClaims.approve, { params: { businessId, storeId, claimId } }),
    onSuccess: (_, claimId) => {
      settle(claimId, false);
    },
    onError: (_, claimId) => {
      settle(claimId, true);
    },
  });
  const reject = useMutation({
    mutationFn: ({ claimId, reason }: { claimId: string; reason: string | null }) =>
      api.call(endpoints.shiftClaims.reject, {
        params: { businessId, storeId, claimId },
        body: { reason },
      }),
    onSuccess: (_, { claimId }) => {
      settle(claimId, false);
    },
    onError: (_, { claimId }) => {
      settle(claimId, true);
    },
  });
  return { approve, reject };
}
