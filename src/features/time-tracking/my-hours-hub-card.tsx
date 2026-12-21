import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { GroupedList, GroupedListItem } from '@/components/grouped-list';
import { useLocale } from '@/lib/use-locale';
import { formatHours, monthSummary } from './my-hours-format';
import { myTimeEntriesQuery } from './my-hours-queries';

/** The current month's worked time on the hub; hidden until it is known. */
export function MyHoursHubCard({ businessId, month }: { businessId: string; month: string }) {
  const { t } = useTranslation(['app', 'timeTracking']);
  const router = useRouter();
  const locale = useLocale();
  const entries = useQuery(myTimeEntriesQuery(businessId, month));
  if (!entries.data) return null;
  return (
    <GroupedList testID="home-my-hours">
      <GroupedListItem
        icon="time-outline"
        title={t('app:home.thisMonth', {
          hours: formatHours(monthSummary(entries.data).workedMinutes, locale),
        })}
        subtitle={t('timeTracking:myHours.title')}
        onPress={() => {
          router.push('/my-hours');
        }}
        testID="home-my-hours-open"
      />
    </GroupedList>
  );
}
