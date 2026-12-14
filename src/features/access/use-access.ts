import { endpoints, type MyPermissions } from '@kvnann/gastroflow-contracts';
import { hasAccess, type Section, type StoreActor } from '@kvnann/gastroflow-domain';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { useAppContext } from '@/features/context/context-provider';
import { api } from '@/lib/api';

/** Same key as the web: the signed-in member's effective permissions in one store. */
export function myPermissionsQuery(businessId: string, storeId: string) {
  return queryOptions({
    queryKey: [businessId, storeId, 'my-permissions'],
    queryFn: () => api.call(endpoints.permissions.mine, { params: { businessId, storeId } }),
    staleTime: 30_000,
  });
}

/** Converts the API's permission list into the actor the shared domain rules work on. */
export function toActor(permissions: MyPermissions): StoreActor {
  const grants: StoreActor['grants'] = {};
  for (const { section, level, canGrant } of permissions.grants) {
    grants[section] = { level, canGrant };
  }
  return { isOwner: permissions.isOwner, role: permissions.role, grants };
}

const noAccess: StoreActor = { isOwner: false, role: null, grants: {} };

export interface Access {
  /** False until the permissions of the current store are known; until then nothing is granted. */
  ready: boolean;
  /** True when the permissions could not be loaded; `retry` loads them again. */
  failed: boolean;
  retry: () => void;
  can(section: Section, level: 'view' | 'edit'): boolean;
}

/** Permissions of the signed-in user in the selected store, checked with the shared domain rules. */
export function useAccess(): Access {
  const { membership, storeId } = useAppContext();
  const businessId = membership?.business.id ?? null;
  const { data, isError, refetch } = useQuery({
    ...myPermissionsQuery(businessId ?? '', storeId ?? ''),
    enabled: businessId !== null && storeId !== null,
  });
  const actor = data ? toActor(data) : noAccess;
  return {
    ready: data !== undefined,
    failed: isError && data === undefined,
    retry: () => void refetch(),
    can: (section, level) => hasAccess(actor, section, level),
  };
}
