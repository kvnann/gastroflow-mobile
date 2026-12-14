import type { Membership } from '@kvnann/gastroflow-contracts';
import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { secureStorage } from '@/lib/secure-storage';
import {
  isContextScopedQuery,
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

/** Resolves the business and store the app works in; mount it only while a user is signed in. */
export function AppContextProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const memberships = useMemberships();
  // undefined = the stored context has not been read yet.
  const [last, setLast] = useState<StoreContext | null | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    void secureStorage
      .getItemAsync(LAST_CONTEXT_KEY)
      .then(
        (raw) => parseLastContext(raw),
        () => null,
      )
      .then((stored) => {
        // A selection made while the read was pending is newer than the stored one.
        if (!cancelled) setLast((current) => current ?? stored);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const select = useCallback(
    async (businessId: string, storeId: string): Promise<void> => {
      const next = { businessId, storeId };
      // Cached data of the previous business must not show up under the new name.
      queryClient.removeQueries({ predicate: (query) => isContextScopedQuery(query.queryKey) });
      setLast(next);
      try {
        await secureStorage.setItemAsync(LAST_CONTEXT_KEY, serializeContext(next));
      } catch {
        // The choice then only lasts for this launch; the next one starts from the first membership.
      }
    },
    [queryClient],
  );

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
