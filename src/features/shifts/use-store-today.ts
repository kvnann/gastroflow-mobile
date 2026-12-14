import { todayIn } from '@kvnann/gastroflow-domain';
import { useQuery } from '@tanstack/react-query';
import { useAppContext } from '@/features/context/context-provider';
import { storeQuery } from './shift-queries';

/** The selected store's own calendar day, never the device's; undefined until the store is known. */
export function useStoreToday(): {
  businessId: string | null;
  storeId: string | null;
  memberId: string | null;
  today: string | undefined;
  failed: boolean;
  retry: () => void;
} {
  const { membership, storeId } = useAppContext();
  const businessId = membership?.business.id ?? null;
  const store = useQuery({
    ...storeQuery(businessId ?? '', storeId ?? ''),
    enabled: businessId !== null && storeId !== null,
  });
  return {
    businessId,
    storeId,
    memberId: membership?.memberId ?? null,
    today: store.data ? todayIn(store.data.timezone) : undefined,
    failed: store.isError,
    retry: () => void store.refetch(),
  };
}
