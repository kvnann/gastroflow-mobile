import { isoWeekStart } from '@kvnann/gastroflow-domain';
import { pushDataSchema, type Membership, type PushData } from '@kvnann/gastroflow-contracts';
import type { RenderableNotification } from '@/features/notifications/notification-text';

export type NotificationRoute =
  | {
      pathname: '/shift/[shiftId]';
      params: { shiftId: string; businessId: string; storeId: string };
    }
  | { pathname: '/claims' }
  | { pathname: '/availability' }
  | {
      pathname: '/availability/[requestId]';
      params: { requestId: string; businessId: string; storeId: string };
    }
  | { pathname: '/vacation' }
  | { pathname: '/' }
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

const absenceDecisionTypes: readonly string[] = [
  'absence.approved',
  'absence.rejected',
  'absence.recorded',
  'absence.cancelled',
];

/**
 * Where tapping a push leads. Malformed data is ignored (null); a type this app does not know
 * yet, or a shift push that lost its shift or store, opens the inbox.
 */
export function routeForNotification(data: unknown): NotificationRoute | null {
  const push = parsePushData(data);
  if (push === null) return null;
  if (push.type === 'shift_claim.created') return { pathname: '/claims' };
  if (push.type === 'shift_plan.published') {
    // Older pushes carry no week, so the plan then opens on the current one.
    return {
      pathname: '/plan',
      params: push.date ? { week: isoWeekStart(push.date) } : {},
    };
  }
  // The push has no request id, so the list of open requests is the closest screen.
  if (push.type.startsWith('availability_request.')) return { pathname: '/availability' };
  if (absenceDecisionTypes.includes(push.type)) return { pathname: '/vacation' };
  if (push.type === 'schedule_run.finished') return { pathname: '/' };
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
    case 'availability_request.opened':
    case 'availability_request.reminder':
      return {
        pathname: '/availability/[requestId]',
        params: { requestId: n.payload.requestId, businessId, storeId: n.payload.storeId },
      };
    case 'absence.approved':
    case 'absence.rejected':
    case 'absence.recorded':
    case 'absence.cancelled':
      return { pathname: '/vacation' };
    // Managers approve and correct on the web; the inbox row has nothing to open.
    case 'absence.requested':
    case 'time_correction.created':
      return { pathname: '/notifications' };
    case 'schedule_run.finished':
      return { pathname: '/' };
    default:
      return {
        pathname: '/shift/[shiftId]',
        params: { shiftId: n.payload.shiftId, businessId, storeId: n.payload.storeId },
      };
  }
}

/** Screens that show the selected business and store, unlike shifts (own store) and the inbox. */
function selectsStore(route: NotificationRoute): boolean {
  return (
    route.pathname !== '/shift/[shiftId]' &&
    route.pathname !== '/notifications' &&
    route.pathname !== '/availability/[requestId]'
  );
}

/**
 * The store to select before opening an inbox entry: `/plan` and `/claims` show the selected
 * store, so an entry of another store switches first. Null when the current store fits or the
 * store is no longer active for the user (the screen then shows the current one).
 */
export function inboxStoreSwitch(
  n: RenderableNotification,
  route: NotificationRoute,
  currentStoreId: string | null,
  activeStoreIds: readonly string[],
): string | null {
  if (!selectsStore(route)) return null;
  const target = n.payload.storeId;
  return target !== currentStoreId && activeStoreIds.includes(target) ? target : null;
}

/** Whether a push in the foreground gets a banner: only ours, and only while someone is signed in. */
export function showsBanner(data: unknown, signedIn: boolean): boolean {
  return signedIn && parsePushData(data) !== null;
}

/** Cached data a push makes stale: the inbox and every shift view of the business. */
export function queriesToRefresh(push: PushData): readonly (readonly unknown[])[] {
  const { businessId, storeId } = push;
  return [
    [businessId, 'notifications'],
    [businessId, 'me', 'shifts'],
    [businessId, 'me', 'availability-requests'],
    [businessId, 'me', 'absences'],
    [businessId, 'me', 'vacation-balance'],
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
 * longer has an active store in that business, and otherwise switches business or store before
 * navigating, because the plan and the claims show the selected store. Shift links carry their own
 * store, so the shift screen handles a change itself.
 */
export function planTap(input: {
  data: unknown;
  signedIn: boolean;
  ready: boolean;
  memberships: readonly Membership[];
  currentBusinessId: string | null;
  currentStoreId: string | null;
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
    selectsStore(route) &&
    (input.currentBusinessId !== push.businessId ||
      (store !== undefined && store.id !== input.currentStoreId));
  return {
    kind: 'go',
    route,
    switchTo: needsSwitch ? { businessId: push.businessId, storeId: fallback.id } : null,
  };
}
