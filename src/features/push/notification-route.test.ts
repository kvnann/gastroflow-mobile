import { describe, expect, it } from 'vitest';
import type { Membership } from '@kvnann/gastroflow-contracts';
import {
  inboxRoute,
  planTap,
  queriesToRefresh,
  routeForNotification,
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
const signedIn = { signedIn: true, ready: true, currentBusinessId: B };

describe('planTap', () => {
  it('waits until signed in and the memberships are known', () => {
    const input = { data: base, memberships: [membership(B)], currentBusinessId: null };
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
});

describe('queriesToRefresh', () => {
  it('covers the inbox and the shift views of the store', () => {
    const push = parsePushData(base);
    if (push === null) throw new Error('fixture is not push data');
    expect(queriesToRefresh(push)).toEqual([
      [B, 'notifications'],
      [B, 'me', 'shifts'],
      [B, S, 'shifts'],
      [B, S, 'open-shifts'],
      [B, S, 'shift-claims'],
    ]);
  });
});
