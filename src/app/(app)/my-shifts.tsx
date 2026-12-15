import { addDays } from '@kvnann/gastroflow-domain';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text } from 'react-native';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { errorMessage } from '@/features/auth/auth-errors';
import { useAppContext } from '@/features/context/context-provider';
import { myShiftsQuery } from '@/features/shifts/shift-queries';
import { OwnShiftList } from '@/features/shifts/own-shift-list';
import { useStoreToday } from '@/features/shifts/use-store-today';
import { usePullToRefresh } from '@/lib/use-pull-to-refresh';
import { colors, text } from '@/theme';

/** Weeks of own shifts shown ahead. */
const WEEKS_AHEAD = 4;

export default function MyShiftsScreen() {
  const { t } = useTranslation(['shifts', 'common', 'errors', 'app']);
  const refresh = usePullToRefresh();
  const { membership } = useAppContext();
  const { businessId, today, failed, retry } = useStoreToday();
  const multiStore = (membership?.stores.filter((s) => s.status === 'active').length ?? 0) > 1;
  const range =
    today === undefined ? null : { from: today, to: addDays(today, WEEKS_AHEAD * 7 - 1) };
  const shifts = useQuery({
    ...myShiftsQuery(businessId ?? '', range ?? { from: '', to: '' }),
    enabled: businessId !== null && range !== null,
  });

  if (failed || (shifts.isError && shifts.data === undefined)) {
    return (
      <Screen edges={['bottom', 'left', 'right']}>
        <Text style={text.error}>
          {shifts.isError ? errorMessage(t, shifts.error) : t('app:shifts.loadError')}
        </Text>
        <Button
          label={t('common:retry')}
          variant="secondary"
          onPress={() => {
            if (failed) retry();
            else void shifts.refetch();
          }}
        />
      </Screen>
    );
  }
  if (today === undefined || shifts.isPending) {
    return (
      <Screen edges={['bottom', 'left', 'right']}>
        <ActivityIndicator color={colors.primary} accessibilityLabel={t('common:loading')} />
      </Screen>
    );
  }

  return (
    <Screen edges={['bottom', 'left', 'right']} refreshControl={refresh.refreshControl} alignTop>
      {shifts.data.length === 0 ? (
        <Text style={text.body} testID="my-shifts-empty">
          {t('shifts:myShifts.empty')}
        </Text>
      ) : (
        <OwnShiftList
          shifts={shifts.data}
          today={today}
          businessId={businessId ?? ''}
          showStore={multiStore}
          testID="my-shift"
        />
      )}
    </Screen>
  );
}
