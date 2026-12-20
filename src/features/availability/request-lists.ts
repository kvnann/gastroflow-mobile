import type { MyAvailabilityRequest } from '@kvnann/gastroflow-contracts';

/** Open requests the person has not answered yet, the earliest deadline first. */
export function unansweredRequests(
  requests: readonly MyAvailabilityRequest[],
): MyAvailabilityRequest[] {
  return requests
    .filter((request) => request.status === 'open' && request.myResponse === null)
    .sort((a, b) => a.deadline.localeCompare(b.deadline));
}

/** Open requests first (earliest deadline first), then closed ones, newest first. */
export function sortRequests(requests: readonly MyAvailabilityRequest[]): MyAvailabilityRequest[] {
  return [...requests].sort((a, b) =>
    a.status === b.status
      ? a.status === 'open'
        ? a.deadline.localeCompare(b.deadline)
        : b.deadline.localeCompare(a.deadline)
      : a.status === 'open'
        ? -1
        : 1,
  );
}
