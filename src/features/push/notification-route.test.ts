import { describe, expect, it } from 'vitest';
import type { Membership } from '@kvnann/gastroflow-contracts';
import {
  inboxRoute,
  inboxStoreSwitch,
  planTap,
  queriesToRefresh,
  routeForNotification,
  showsBanner,
  parsePushData,
} from './notification-route';

const B = '0196a000-0000-7000-8000-000000000001';
const S = '0196a000-0000-7000-8000-000000000002';
const X = '0196a000-0000-7000-8000-000000000003';
const N = '0196a000-0000-7000-8000-000000000004';
const base = { businessId: B, storeId: S, type: 'shift.changed', shiftId: X, notificationId: N };

describe('routeForNotification', () => {
  it('routes a shift push to the shift in its store', () => {
    expect(routeForNotification(base)).toEqual({
      pathname: '/shift/[shiftId]',
      params: { shiftId: X, businessId: B, storeId: S },
    });
  });

  it('routes a claim request to the claims', () => {
    expect(routeForNotification({ ...base, type: 'shift_claim.created' })).toEqual({
      pathname: '/claims',
    });
  });

  it('routes a published plan to the plan', () => {
    expect(routeForNotification({ ...base, type: 'shift_plan.published', shiftId: null })).toEqual({
      pathname: '/plan',
      params: {},
    });
  });

  it('opens the inbox for an unknown type and ignores garbage', () => {
    expect(routeForNotification({ ...base, type: 'payroll.ready', shiftId: null })).toEqual({
      pathname: '/notifications',
    });
    expect(routeForNotification('x')).toBeNull();
    expect(routeForNotification(null)).toBeNull();
    expect(routeForNotification({ ...base, businessId: 'nope' })).toBeNull();
  });

  it('opens the inbox for a shift push that lost its shift or store', () => {
    expect(routeForNotification({ ...base, shiftId: null })).toEqual({
      pathname: '/notifications',
    });
    expect(routeForNotification({ ...base, storeId: null })).toEqual({
      pathname: '/notifications',
    });
  });
});

describe('availability and absence pushes', () => {
  const R = '0196a000-0000-7000-8000-000000000005';
  it('routes the availability reminder to the list of open requests', () => {
    // The push carries no request id, so the list is the closest screen.
    for (const type of ['availability_request.opened', 'availability_request.reminder']) {
      expect(routeForNotification({ ...base, type, shiftId: null })).toEqual({
        pathname: '/availability',
      });
    }
  });

  it('routes absence decisions to the vacation screen and plan runs home', () => {
    for (const type of ['absence.approved', 'absence.rejected', 'absence.recorded']) {
      expect(routeForNotification({ ...base, type, shiftId: null })).toEqual({
        pathname: '/vacation',
      });
    }
    expect(routeForNotification({ ...base, type: 'absence.cancelled', shiftId: null })).toEqual({
      pathname: '/vacation',
    });
    expect(routeForNotification({ ...base, type: 'schedule_run.finished', shiftId: null })).toEqual(
      { pathname: '/' },
    );
  });

  it('opens the plan week of a published-plan push that carries a date', () => {
    expect(
      routeForNotification({
        ...base,
        type: 'shift_plan.published',
        shiftId: null,
        date: '2026-12-17',
      }),
    ).toEqual({ pathname: '/plan', params: { week: '2026-12-14' } });
  });

  it('switches the store before opening the availability list', () => {
    expect(
      planTap({
        ...signedIn,
        currentStoreId: X,
        data: { ...base, type: 'availability_request.reminder', shiftId: null },
        memberships: [membership(B)],
      }),
    ).toMatchObject({
      kind: 'go',
      route: { pathname: '/availability' },
      switchTo: { businessId: B, storeId: S },
    });
  });

  it('opens the form of the request from an inbox entry', () => {
    expect(
      inboxRoute(
        {
          type: 'availability_request.reminder',
          payload: {
            storeId: S,
            storeName: 'Stammhaus',
            requestId: R,
            from: '2027-01-04',
            to: '2027-01-10',
            deadline: '2026-12-28T10:00:00.000Z',
          },
        },
        B,
      ),
    ).toEqual({
      pathname: '/availability/[requestId]',
      params: { requestId: R, businessId: B, storeId: S },
    });
  });
});

describe('time correction notifications', () => {
  const payload = {
    correctionId: '0196a000-0000-7000-8000-000000000009',
    memberName: 'Lena Fischer',
    workDate: '2027-01-12',
    postLock: false,
    reason: 'Tablet war aus',
    storeId: S,
    storeName: 'Stammhaus',
  };

  it('opens the inbox for the push and for the inbox row', () => {
    expect(
      routeForNotification({ ...base, type: 'time_correction.created', shiftId: null }),
    ).toEqual({ pathname: '/notifications' });
    expect(inboxRoute({ type: 'time_correction.created', payload }, B)).toEqual({
      pathname: '/notifications',
    });
  });
});

describe('inboxRoute', () => {
  const slot = {
    storeId: S,
    storeName: 'Stammhaus',
    date: '2026-12-15',
    startTime: '10:00',
    endTime: '18:00',
  };

  it('opens the week of a published plan', () => {
    expect(
      inboxRoute(
        {
          type: 'shift_plan.published',
          payload: {
            storeId: S,
            storeName: 'Stammhaus',
            weekStarts: ['2026-12-14'],
            shiftCount: 2,
          },
        },
        B,
      ),
    ).toEqual({ pathname: '/plan', params: { week: '2026-12-14' } });
  });

  it('opens the shift, or the claims for a new claim', () => {
    expect(
      inboxRoute({ type: 'shift.assigned', payload: { ...slot, shiftId: X, previous: null } }, B),
    ).toEqual({ pathname: '/shift/[shiftId]', params: { shiftId: X, businessId: B, storeId: S } });
    expect(
      inboxRoute(
        {
          type: 'shift_claim.created',
          payload: { ...slot, shiftId: X, claimId: N, claimantName: 'Lena' },
        },
        B,
      ),
    ).toEqual({ pathname: '/claims' });
  });
});

const membership = (businessId: string, status: 'active' | 'archived' = 'active'): Membership => ({
  business: { id: businessId, displayName: 'Stammhaus GmbH', status: 'active' },
  memberId: N,
  isOwner: false,
  clockCode: 1,
  hasPin: false,
  stores: [{ id: S, name: 'Stammhaus', role: 'worker', status }],
});
const signedIn = { signedIn: true, ready: true, currentBusinessId: B, currentStoreId: S };

describe('inboxStoreSwitch', () => {
  const claim = {
    type: 'shift_claim.created' as const,
    payload: { storeId: S },
  } as unknown as Parameters<typeof inboxStoreSwitch>[0];
  it('switches to the entry store for plan and claims only', () => {
    expect(inboxStoreSwitch(claim, { pathname: '/claims' }, X, [S, X])).toBe(S);
    expect(inboxStoreSwitch(claim, { pathname: '/plan', params: {} }, X, [S, X])).toBe(S);
    expect(inboxStoreSwitch(claim, { pathname: '/claims' }, S, [S, X])).toBeNull();
    expect(inboxStoreSwitch(claim, { pathname: '/claims' }, X, [X])).toBeNull();
    expect(
      inboxStoreSwitch(
        claim,
        { pathname: '/shift/[shiftId]', params: { shiftId: X, businessId: B, storeId: S } },
        X,
        [S],
      ),
    ).toBeNull();
  });
});

describe('planTap', () => {
  it('waits until signed in and the memberships are known', () => {
    const input = {
      data: base,
      memberships: [membership(B)],
      currentBusinessId: null,
      currentStoreId: null,
    };
    expect(planTap({ ...input, signedIn: false, ready: false })).toEqual({ kind: 'wait' });
    expect(planTap({ ...input, signedIn: true, ready: false })).toEqual({ kind: 'wait' });
  });

  it('drops malformed data even before sign-in', () => {
    expect(
      planTap({
        data: 'x',
        signedIn: false,
        ready: false,
        memberships: [],
        currentBusinessId: null,
        currentStoreId: null,
      }),
    ).toEqual({ kind: 'drop' });
  });

  it('drops a tap for a business the user lost access to', () => {
    expect(planTap({ ...signedIn, data: base, memberships: [] })).toEqual({ kind: 'drop' });
    expect(planTap({ ...signedIn, data: base, memberships: [membership(B, 'archived')] })).toEqual({
      kind: 'drop',
    });
  });

  it('opens a shift without switching, the shift screen switches itself', () => {
    expect(
      planTap({
        ...signedIn,
        currentBusinessId: 'other',
        data: base,
        memberships: [membership(B)],
      }),
    ).toMatchObject({ kind: 'go', switchTo: null, route: { pathname: '/shift/[shiftId]' } });
  });

  it('switches business before opening claims of another business', () => {
    const data = { ...base, type: 'shift_claim.created' };
    expect(
      planTap({ ...signedIn, currentBusinessId: 'other', data, memberships: [membership(B)] }),
    ).toEqual({
      kind: 'go',
      route: { pathname: '/claims' },
      switchTo: { businessId: B, storeId: S },
    });
    expect(planTap({ ...signedIn, data, memberships: [membership(B)] })).toMatchObject({
      switchTo: null,
    });
  });

  it('switches to the notification store within the same business', () => {
    const data = { ...base, type: 'shift_claim.created' };
    const memberships = [membership(B)];
    expect(planTap({ ...signedIn, currentStoreId: X, data, memberships })).toEqual({
      kind: 'go',
      route: { pathname: '/claims' },
      switchTo: { businessId: B, storeId: S },
    });
    const plan = { ...base, type: 'shift_plan.published', shiftId: null };
    expect(planTap({ ...signedIn, currentStoreId: X, data: plan, memberships })).toMatchObject({
      switchTo: { businessId: B, storeId: S },
    });
  });
});

describe('queriesToRefresh', () => {
  it('covers the inbox and the shift views of the store', () => {
    const push = parsePushData(base);
    if (push === null) throw new Error('fixture is not push data');
    expect(queriesToRefresh(push)).toEqual([
      [B, 'notifications'],
      [B, 'me', 'shifts'],
      [B, 'me', 'availability-requests'],
      [B, 'me', 'absences'],
      [B, 'me', 'vacation-balance'],
      [B, S, 'shifts'],
      [B, S, 'open-shifts'],
      [B, S, 'shift-claims'],
    ]);
  });
});

describe('showsBanner', () => {
  it('shows ours while signed in only', () => {
    expect(showsBanner(base, true)).toBe(true);
    expect(showsBanner(base, false)).toBe(false);
    expect(showsBanner('x', true)).toBe(false);
  });
});
