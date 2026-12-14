import type { Membership } from '@kvnann/gastroflow-contracts';
import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useSession } from '@/features/session/use-session';
import { secureStorage } from '@/lib/secure-storage';
import {
  isStaleBusinessQuery,
  LAST_CONTEXT_KEY,
  parseLastContext,
  resolveContext,
  serializeContext,
  type StoreContext,
} from './resolve-context';
import { useMemberships } from './use-memberships';

export interface AppContextValue {
  /** `loading` until the memberships and the stored context are known; `error` when memberships could not be loaded. */
  status: 'loading' | 'error' | 'ready';
  memberships: readonly Membership[];
  /** The selected business, or null when the user belongs to none. */
  membership: Membership | null;
  storeId: string | null;
  select: (businessId: string, storeId: string) => Promise<void>;
  retry: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

/**
 * Resolves the business and store the app works in. Mounted once at the root so every screen,
 * including the invitation screen, shares one selection; it stays idle until a user is signed in.
 */
export function AppContextProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { state } = useSession();
  const userId = state.status === 'authenticated' ? state.me.id : null;
  const memberships = useMemberships(userId !== null);
  // Tagged with its user so a selection never carries over to the next account;
  // `last` is undefined until the stored context of the current user has been read.
  const [lastEntry, setLastEntry] = useState<{
    userId: string;
    value: StoreContext | null;
  } | null>(null);
  const last = lastEntry !== null && lastEntry.userId === userId ? lastEntry.value : undefined;

  useEffect(() => {
    if (userId === null) return;
    let cancelled = false;
    void secureStorage
      .getItemAsync(LAST_CONTEXT_KEY)
      .then(
        (raw) => parseLastContext(raw),
        () => null,
      )
      .then((stored) => {
        // A selection made while the read was pending is newer than the stored one.
        if (!cancelled) {
          setLastEntry((current) =>
            current?.userId === userId ? current : { userId, value: stored },
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const select = useCallback(
    async (businessId: string, storeId: string): Promise<void> => {
      const next = { businessId, storeId };
      if (userId !== null) setLastEntry({ userId, value: next });
      try {
        await secureStorage.setItemAsync(LAST_CONTEXT_KEY, serializeContext(next));
      } catch {
        // The choice then only lasts for this launch; the next one starts from the first membership.
      }
    },
    [userId],
  );

  const resolvedBusinessId =
    memberships.data === undefined || last === undefined
      ? undefined
      : (resolveContext(memberships.data, last)?.businessId ?? null);
  const previousBusinessId = useRef<string | null>(null);
  useEffect(() => {
    if (resolvedBusinessId === undefined) return;
    const previous = previousBusinessId.current;
    previousBusinessId.current = resolvedBusinessId;
    // Whatever way the business changed (picker, join, lost access), its cached data must not show under the new one.
    queryClient.removeQueries({
      predicate: (query) => isStaleBusinessQuery(query.queryKey, previous, resolvedBusinessId),
    });
  }, [resolvedBusinessId, queryClient]);

  useEffect(() => {
    if (userId === null) previousBusinessId.current = null;
  }, [userId]);

  const retry = useCallback(() => {
    void memberships.refetch();
  }, [memberships]);

  const value = useMemo<AppContextValue>(() => {
    const data = memberships.data;
    if (data === undefined || last === undefined) {
      return {
        status: memberships.isError ? 'error' : 'loading',
        memberships: [],
        membership: null,
        storeId: null,
        select,
        retry,
      };
    }
    const resolved = resolveContext(data, last);
    return {
      status: 'ready',
      memberships: data,
      membership: data.find((entry) => entry.business.id === resolved?.businessId) ?? null,
      storeId: resolved?.storeId ?? null,
      select,
      retry,
    };
  }, [memberships.data, memberships.isError, last, select, retry]);

  return <AppContext value={value}>{children}</AppContext>;
}

export function useAppContext(): AppContextValue {
  const value = use(AppContext);
  if (value === null) throw new Error('useAppContext must be used inside AppContextProvider');
  return value;
}
