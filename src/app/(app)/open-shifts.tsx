import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text } from 'react-native';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { errorMessage } from '@/features/auth/auth-errors';
import { ClaimBanner } from '@/features/claims/claim-banner';
import type { ClaimOutcome } from '@/features/claims/claim-state';
import { OpenShiftCard } from '@/features/claims/open-shift-card';
import { openShiftRange, openShiftsQuery } from '@/features/claims/use-claims';
import { DaySections } from '@/features/shifts/day-sections';
import { groupByDay } from '@/features/shifts/group-by-day';
import { useStoreToday } from '@/features/shifts/use-store-today';
import { colors, text } from '@/theme';

export default function OpenShiftsScreen() {
  const { t } = useTranslation(['shifts', 'common', 'errors', 'app']);
  const router = useRouter();
  const { businessId, storeId, today, failed, retry } = useStoreToday();
  const [outcome, setOutcome] = useState<ClaimOutcome | null>(null);
  const range = today === undefined ? null : openShiftRange(today);
  const open = useQuery({
    ...openShiftsQuery(businessId ?? '', storeId ?? '', range ?? { from: '', to: '' }),
    enabled: businessId !== null && storeId !== null && range !== null,
  });
  const days = useMemo(
    () =>
      groupByDay(
        (open.data?.items ?? []).map((item) => ({
          date: item.shift.date,
          startsAt: item.shift.startsAt,
          item,
        })),
      ),
    [open.data],
  );

  if (failed || (open.isError && open.data === undefined)) {
    return (
      <Screen edges={['bottom', 'left', 'right']}>
        <Text style={text.error}>
          {open.isError ? errorMessage(t, open.error) : t('app:shifts.loadError')}
        </Text>
        <Button
          label={t('common:retry')}
          variant="secondary"
          onPress={() => {
            if (failed) retry();
            else void open.refetch();
          }}
        />
      </Screen>
    );
  }
  if (today === undefined || businessId === null || storeId === null || open.isPending) {
    return (
      <Screen edges={['bottom', 'left', 'right']}>
        <ActivityIndicator color={colors.primary} accessibilityLabel={t('common:loading')} />
      </Screen>
    );
  }

  const claimMode = open.data.claimMode;
  return (
    <DaySections
      days={days}
      today={today}
      keyOf={(entry) => entry.item.shift.id}
      refreshing={open.isRefetching}
      onRefresh={() => void open.refetch()}
      header={<ClaimBanner outcome={outcome} />}
      empty={
        <Text style={text.body} testID="open-shifts-empty">
          {t('shifts:openShifts.empty')}
        </Text>
      }
      renderItem={(entry) => (
        <OpenShiftCard
          item={entry.item}
          claimMode={claimMode}
          businessId={businessId}
          storeId={storeId}
          today={today}
          onOutcome={setOutcome}
          onPress={() => {
            router.push({
              pathname: '/shift/[shiftId]',
              params: { shiftId: entry.item.shift.id, businessId, storeId },
            });
          }}
        />
      )}
    />
  );
}
