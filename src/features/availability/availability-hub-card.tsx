import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { GroupedList, GroupedListItem } from '@/components/grouped-list';
import { storeQuery } from '@/features/shifts/shift-queries';
import { useLocale } from '@/lib/use-locale';
import { myAvailabilityRequestsQuery } from './availability-queries';
import { unansweredRequests } from './request-lists';

/** Reminder on the hub for the earliest open availability request the person has not answered. */
export function AvailabilityHubCard({ businessId }: { businessId: string }) {
  const { t } = useTranslation(['app']);
  const router = useRouter();
  const locale = useLocale();
  const requests = useQuery(myAvailabilityRequestsQuery(businessId));
  const next = unansweredRequests(requests.data ?? [])[0];
  const store = useQuery({
    ...storeQuery(businessId, next?.storeId ?? ''),
    enabled: next !== undefined,
  });
  if (next === undefined) return null;
  const deadline = new Intl.DateTimeFormat(locale, {
    dateStyle: 'short',
    timeStyle: 'short',
    ...(store.data ? { timeZone: store.data.timezone } : {}),
  }).format(new Date(next.deadline));
  return (
    <GroupedList testID="home-availability">
      <GroupedListItem
        icon="calendar-outline"
        title={t('app:home.availabilityDue', { deadline })}
        subtitle={next.storeName}
        onPress={() => {
          router.push({
            pathname: '/availability/[requestId]',
            params: { requestId: next.id, businessId, storeId: next.storeId },
          });
        }}
        testID="home-availability-open"
      />
    </GroupedList>
  );
}
