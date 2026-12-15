import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { GroupedList, GroupedListItem } from '@/components/grouped-list';
import { useLocale } from '@/lib/use-locale';
import { formatHours, formatListWhen, shiftMinutes } from './format';

interface OwnShift {
  id: string;
  storeId: string;
  storeName: string;
  description?: string | null;
  date: string;
  startTime: string;
  startsAt: string;
  endsAt: string;
}

/**
 * The signed-in person's shifts as a grouped list. With `limit`, shows that many and a
 * "See all" link when there are more.
 */
export function OwnShiftList({
  shifts,
  today,
  businessId,
  showStore,
  limit,
  onSeeAll,
  testID,
}: {
  shifts: readonly OwnShift[];
  today: string;
  businessId: string;
  /** Title rows with the store rather than the shift note, for people in several stores. */
  showStore: boolean;
  limit?: number;
  onSeeAll?: () => void;
  testID: string;
}) {
  const { t } = useTranslation(['app']);
  const router = useRouter();
  const locale = useLocale();
  const shown = limit === undefined ? shifts : shifts.slice(0, limit);
  const seeAll =
    limit !== undefined && shifts.length > limit && onSeeAll !== undefined
      ? { label: t('app:list.seeAll'), onPress: onSeeAll, testID: `${testID}-see-all` }
      : undefined;
  return (
    <GroupedList testID={testID} {...(seeAll ? { seeAll } : {})}>
      {shown.map((shift) => (
        <GroupedListItem
          key={shift.id}
          icon="briefcase-outline"
          title={showStore ? shift.storeName : (shift.description ?? shift.storeName)}
          subtitle={`${formatListWhen(shift.date, shift.startTime, locale, today)} · ${formatHours(shiftMinutes(shift), locale)}`}
          testID={`${testID}-${shift.id}`}
          onPress={() => {
            router.push({
              pathname: '/shift/[shiftId]',
              params: { shiftId: shift.id, businessId, storeId: shift.storeId },
            });
          }}
        />
      ))}
    </GroupedList>
  );
}
