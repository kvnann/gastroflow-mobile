import { pushDataSchema, type Membership, type PushData } from '@kvnann/gastroflow-contracts';
import type { RenderableNotification } from '@/features/notifications/notification-text';

export type NotificationRoute =
  | {
      pathname: '/shift/[shiftId]';
      params: { shiftId: string; businessId: string; storeId: string };
    }
  | { pathname: '/claims' }
  | { pathname: '/plan'; params: { week?: string } }
  | { pathname: '/notifications' };

/** Push data of a notification, or null when it is not shaped like one of ours. */
export function parsePushData(data: unknown): PushData | null {
  const parsed = pushDataSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}

const shiftTypes: readonly string[] = [
  'shift.assigned',
  'shift.changed',
  'shift.unassigned',
  'shift.cancelled',
  'shift_claim.approved',
  'shift_claim.rejected',
];

/**
 * Where tapping a push leads. Malformed data is ignored (null); a type this app does not know
 * yet, or a shift push that lost its shift or store, opens the inbox.
 */
export function routeForNotification(data: unknown): NotificationRoute | null {
  const push = parsePushData(data);
  if (push === null) return null;
  if (push.type === 'shift_claim.created') return { pathname: '/claims' };
  // The push carries no week, so the plan opens on the current one.
  if (push.type === 'shift_plan.published') return { pathname: '/plan', params: {} };
  if (shiftTypes.includes(push.type) && push.shiftId !== null && push.storeId !== null) {
    return {
      pathname: '/shift/[shiftId]',
      params: { shiftId: push.shiftId, businessId: push.businessId, storeId: push.storeId },
    };
  }
  return { pathname: '/notifications' };
}

/** Where tapping an inbox entry leads; unlike a push, the stored payload knows the plan's week. */
export function inboxRoute(n: RenderableNotification, businessId: string): NotificationRoute {
  switch (n.type) {
    case 'shift_claim.created':
      return { pathname: '/claims' };
    case 'shift_plan.published': {
      const week = n.payload.weekStarts[0];
      return { pathname: '/plan', params: week === undefined ? {} : { week } };
    }
    default:
      return {
        pathname: '/shift/[shiftId]',
        params: { shiftId: n.payload.shiftId, businessId, storeId: n.payload.storeId },
      };
  }
}

/** Cached data a push makes stale: the inbox and every shift view of the business. */
export function queriesToRefresh(push: PushData): readonly (readonly unknown[])[] {
  const { businessId, storeId } = push;
  return [
    [businessId, 'notifications'],
    [businessId, 'me', 'shifts'],
    ...(storeId === null
      ? []
      : [
          [businessId, storeId, 'shifts'],
          [businessId, storeId, 'open-shifts'],
          [businessId, storeId, 'shift-claims'],
        ]),
  ];
}

export type TapPlan =
  | { kind: 'wait' }
  | { kind: 'drop' }
  | {
      kind: 'go';
      route: NotificationRoute;
      /** Business and store to select before navigating; null when the current one fits. */
      switchTo: { businessId: string; storeId: string } | null;
    };

/**
 * What to do with a tapped push. It waits until the user is signed in and the memberships are
 * loaded (a cold start or a sign-in detour), drops it when the data is malformed or the user no
 * longer has an active store in that business, and otherwise switches business before navigating.
 * Shift links carry their own store, so the shift screen handles a store change itself.
 */
export function planTap(input: {
  data: unknown;
  signedIn: boolean;
  ready: boolean;
  memberships: readonly Membership[];
  currentBusinessId: string | null;
}): TapPlan {
  const route = routeForNotification(input.data);
  const push = parsePushData(input.data);
  if (route === null || push === null) return { kind: 'drop' };
  if (!input.signedIn || !input.ready) return { kind: 'wait' };
  const store = input.memberships
    .find((membership) => membership.business.id === push.businessId)
    ?.stores.find(
      (candidate) =>
        candidate.status === 'active' && (push.storeId === null || candidate.id === push.storeId),
    );
  const fallback =
    store ??
    input.memberships
      .find((membership) => membership.business.id === push.businessId)
      ?.stores.find((candidate) => candidate.status === 'active');
  if (fallback === undefined) return { kind: 'drop' };
  const needsSwitch =
    input.currentBusinessId !== push.businessId && route.pathname !== '/shift/[shiftId]';
  return {
    kind: 'go',
    route,
    switchTo: needsSwitch ? { businessId: push.businessId, storeId: fallback.id } : null,
  };
}
