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

/** User-level queries (key starts with `me`) survive a context switch; everything else belongs to a business. */
export function isContextScopedQuery(queryKey: readonly unknown[]): boolean {
  return queryKey[0] !== 'me';
}
