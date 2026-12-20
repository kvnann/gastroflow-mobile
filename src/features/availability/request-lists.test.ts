import type { MyAvailabilityRequest } from '@kvnann/gastroflow-contracts';
import { describe, expect, it } from 'vitest';
import { sortRequests, unansweredRequests } from './request-lists';

const request = (
  id: string,
  status: 'open' | 'closed',
  deadline: string,
  answered = false,
): MyAvailabilityRequest =>
  ({ id, status, deadline, myResponse: answered ? {} : null }) as unknown as MyAvailabilityRequest;

describe('request lists', () => {
  const list = [
    request('closed-old', 'closed', '2026-11-01T10:00:00Z'),
    request('open-late', 'open', '2026-12-30T10:00:00Z'),
    request('closed-new', 'closed', '2026-12-01T10:00:00Z'),
    request('open-soon', 'open', '2026-12-22T10:00:00Z', true),
    request('open-first', 'open', '2026-12-21T10:00:00Z'),
  ];

  it('puts open requests first by deadline, then closed ones newest first', () => {
    expect(sortRequests(list).map((r) => r.id)).toEqual([
      'open-first',
      'open-soon',
      'open-late',
      'closed-new',
      'closed-old',
    ]);
  });

  it('reminds only about open requests without a response', () => {
    expect(unansweredRequests(list).map((r) => r.id)).toEqual(['open-first', 'open-late']);
  });
});
