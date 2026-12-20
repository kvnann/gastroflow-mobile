import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { GroupedList, GroupedListItem } from '@/components/grouped-list';
import { useLocale } from '@/lib/use-locale';
import { vacationBalanceQuery } from './absence-queries';
import { formatDays } from './days-format';

/** Remaining vacation of the store's current year on the hub; hidden until the balance is known. */
export function VacationHubCard({ businessId, year }: { businessId: string; year: number }) {
  const { t } = useTranslation(['app', 'absences']);
  const router = useRouter();
  const locale = useLocale();
  const balance = useQuery(vacationBalanceQuery(businessId, year));
  if (!balance.data) return null;
  return (
    <GroupedList testID="home-vacation">
      <GroupedListItem
        icon="sunny-outline"
        title={t('app:home.vacationLeft', { days: formatDays(balance.data.remaining, locale) })}
        subtitle={t('absences:balance.year', { year })}
        onPress={() => {
          router.push('/vacation');
        }}
        testID="home-vacation-open"
      />
    </GroupedList>
  );
}
