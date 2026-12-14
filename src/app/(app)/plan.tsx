import { addDays, isoWeekStart } from '@kvnann/gastroflow-domain';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { errorMessage } from '@/features/auth/auth-errors';
import { DaySections } from '@/features/shifts/day-sections';
import { formatShortDate } from '@/features/shifts/format';
import { groupByDay } from '@/features/shifts/group-by-day';
import { planRangeQuery } from '@/features/shifts/shift-queries';
import { ShiftRow, type ShiftTone } from '@/features/shifts/shift-row';
import { useStoreToday } from '@/features/shifts/use-store-today';
import { resolveWeekStart, weekRange } from '@/features/shifts/week';
import { useLocale } from '@/lib/use-locale';
import { colors, space, text } from '@/theme';

export default function PlanScreen() {
  const { t } = useTranslation(['shifts', 'common', 'errors', 'app']);
  const router = useRouter();
  const locale = useLocale();
  const params = useLocalSearchParams<{ week?: string | string[] }>();
  const { businessId, storeId, memberId, today, failed, retry } = useStoreToday();
  const weekStart = resolveWeekStart(params.week, today ?? '1970-01-05');
  const range = weekRange(weekStart);
  const plan = useQuery({
    ...planRangeQuery(businessId ?? '', storeId ?? '', range),
    enabled: businessId !== null && storeId !== null && today !== undefined,
  });
  const names = useMemo(
    () =>
      new Map(
        (plan.data?.roster ?? []).map((person) => [
          person.memberId,
          `${person.firstName} ${person.lastName}`,
        ]),
      ),
    [plan.data],
  );
  const days = useMemo(() => groupByDay(plan.data?.shifts ?? []), [plan.data]);

  if (failed || (plan.isError && plan.data === undefined)) {
    return (
      <Screen edges={['bottom', 'left', 'right']}>
        <Text style={text.error}>
          {plan.isError ? errorMessage(t, plan.error) : t('app:shifts.loadError')}
        </Text>
        <Button
          label={t('common:retry')}
          variant="secondary"
          onPress={() => {
            if (failed) retry();
            else void plan.refetch();
          }}
        />
      </Screen>
    );
  }
  if (today === undefined || plan.isPending) {
    return (
      <Screen edges={['bottom', 'left', 'right']}>
        <ActivityIndicator color={colors.primary} accessibilityLabel={t('common:loading')} />
      </Screen>
    );
  }

  const goTo = (week: string): void => {
    router.setParams({ week });
  };
  const thisWeek = isoWeekStart(today);

  return (
    <DaySections
      days={days}
      today={today}
      keyOf={(shift) => shift.id}
      refreshing={plan.isRefetching}
      onRefresh={() => void plan.refetch()}
      header={
        <View style={styles.week}>
          <Text style={text.label} accessibilityRole="header" testID="plan-week">
            {t('app:shifts.weekRange', {
              from: formatShortDate(range.from, locale),
              to: formatShortDate(range.to, locale),
            })}
          </Text>
          <View style={styles.nav}>
            <View style={styles.navButton}>
              <Button
                label={t('shifts:grid.previousWeek')}
                variant="secondary"
                onPress={() => {
                  goTo(addDays(weekStart, -7));
                }}
                testID="plan-previous"
              />
            </View>
            <View style={styles.navButton}>
              <Button
                label={t('shifts:grid.nextWeek')}
                variant="secondary"
                onPress={() => {
                  goTo(addDays(weekStart, 7));
                }}
                testID="plan-next"
              />
            </View>
          </View>
          <Button
            label={t('shifts:grid.thisWeek')}
            variant="link"
            disabled={weekStart === thisWeek}
            onPress={() => {
              goTo(thisWeek);
            }}
            testID="plan-today"
          />
        </View>
      }
      empty={
        <Text style={text.body} testID="plan-empty">
          {t('shifts:grid.empty')}
        </Text>
      }
      renderItem={(shift) => {
        const own = memberId !== null && shift.assigneeMemberId === memberId;
        const open = shift.assigneeMemberId === null && shift.published;
        const tone: ShiftTone = own ? 'own' : open ? 'open' : 'default';
        const title = own
          ? t('app:shifts.you')
          : shift.assigneeMemberId === null
            ? t('app:shifts.openShift')
            : (names.get(shift.assigneeMemberId) ?? '');
        return (
          <ShiftRow
            shift={shift}
            title={title}
            tone={tone}
            draftLabel={shift.published ? undefined : t('shifts:grid.draft')}
            testID={`plan-shift-${shift.id}`}
            onPress={() => {
              router.push({
                pathname: '/shift/[shiftId]',
                params: {
                  shiftId: shift.id,
                  businessId: businessId ?? '',
                  storeId: shift.storeId,
                },
              });
            }}
          />
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  week: { gap: space[2] },
  nav: { flexDirection: 'row', gap: space[2] },
  navButton: { flex: 1 },
});
