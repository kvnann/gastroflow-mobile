import type { Membership } from '@kvnann/gastroflow-contracts';
import { z } from 'zod';

/** The business and store the app is currently scoped to. */
export interface StoreContext {
  businessId: string;
  storeId: string;
}

/** SecureStore key of the last selected context. */
export const LAST_CONTEXT_KEY = 'gf.lastContext';

const storedContextSchema = z.object({ businessId: z.string().min(1), storeId: z.string().min(1) });

/** Reads a stored context; anything missing or malformed counts as none. */
export function parseLastContext(raw: string | null): StoreContext | null {
  if (raw === null) return null;
  try {
    const parsed = storedContextSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** Serialises a context for storage. */
export function serializeContext(context: StoreContext): string {
  return JSON.stringify({ businessId: context.businessId, storeId: context.storeId });
}

function hasActiveStore(memberships: readonly Membership[], context: StoreContext): boolean {
  return memberships.some(
    (membership) =>
      membership.business.id === context.businessId &&
      membership.stores.some((store) => store.id === context.storeId && store.status === 'active'),
  );
}

/**
 * Picks the context to open: the last one while the user still has access to that store,
 * otherwise the first active store of the first membership, otherwise null (nothing to join yet).
 */
export function resolveContext(
  memberships: readonly Membership[],
  last: StoreContext | null,
): StoreContext | null {
  if (last && hasActiveStore(memberships, last)) {
    return { businessId: last.businessId, storeId: last.storeId };
  }
  for (const membership of memberships) {
    const store = membership.stores.find((candidate) => candidate.status === 'active');
    if (store) return { businessId: membership.business.id, storeId: store.id };
  }
  return null;
}

export type ContextSwitchPlan =
  | { kind: 'none' }
  | { kind: 'switch'; businessId: string; storeId: string }
  | { kind: 'unavailable' };

/**
 * What a link that names a business and store needs: nothing when it matches the current context
 * or names none, a switch when the user has an active store there, otherwise it cannot be opened.
 */
export function planContextSwitch(
  memberships: readonly Membership[],
  current: StoreContext | null,
  requested: { businessId?: string | undefined; storeId?: string | undefined },
): ContextSwitchPlan {
  const { businessId, storeId } = requested;
  if (businessId === undefined || storeId === undefined) return { kind: 'none' };
  if (current?.businessId === businessId && current.storeId === storeId) return { kind: 'none' };
  if (!hasActiveStore(memberships, { businessId, storeId })) return { kind: 'unavailable' };
  return { kind: 'switch', businessId, storeId };
}

/** The user belongs to businesses, but none of them has an active store left. */
export function hasOnlyArchivedStores(memberships: readonly Membership[]): boolean {
  return (
    memberships.length > 0 &&
    memberships.every((membership) => membership.stores.every((store) => store.status !== 'active'))
  );
}

/** Keys that belong to the user or to an invitation link, not to the selected business. */
const UNSCOPED_ROOTS: readonly unknown[] = ['me', 'invitations'];

/** User-level queries survive a context switch; everything else belongs to a business and its key must contain the `businessId`. */
export function isContextScopedQuery(queryKey: readonly unknown[]): boolean {
  return !UNSCOPED_ROOTS.includes(queryKey[0]);
}

/**
 * Whether a cached query must be dropped because the resolved business changed from `previous`
 * to `next`: only after a business was resolved before, and only for business-scoped queries
 * whose key does not already carry the new business.
 */
export function isStaleBusinessQuery(
  queryKey: readonly unknown[],
  previous: string | null,
  next: string | null,
): boolean {
  if (previous === null || previous === next) return false;
  if (!isContextScopedQuery(queryKey)) return false;
  return next === null || !queryKey.includes(next);
}
