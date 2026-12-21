import type { MyTimeEntry } from '@kvnann/gastroflow-contracts';
import { useQueries, useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { errorMessage } from '@/features/auth/auth-errors';
import { DaySections } from '@/features/shifts/day-sections';
import { storeQuery } from '@/features/shifts/shift-queries';
import { useStoreToday } from '@/features/shifts/use-store-today';
import { DayEntryRow } from '@/features/time-tracking/day-entry-row';
import {
  formatHours,
  groupByDay,
  hasSeveralStores,
  monthSummary,
  recentMonths,
} from '@/features/time-tracking/my-hours-format';
import { myTimeEntriesQuery } from '@/features/time-tracking/my-hours-queries';
import { useLocale } from '@/lib/use-locale';
import { colors, radius, shadow, space, text } from '@/theme';

/** Month label such as "January 2027"; the month is a calendar value, so it is formatted in UTC. */
function monthLabel(month: string, locale: string): string {
  const [year = 0, number = 1] = month.split('-').map(Number);
  return new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(Date.UTC(year, number - 1, 1));
}

/** The person's own clocked time per month: entries by day, flags, corrections and the month's totals. */
export default function MyHoursScreen() {
  const { t } = useTranslation(['timeTracking', 'app', 'common', 'errors']);
  const locale = useLocale();
  const { businessId, today, failed, retry } = useStoreToday();
  // 0 is the store's current month, 12 the same month a year earlier.
  const [back, setBack] = useState(0);
  const months = useMemo(() => (today === undefined ? [] : recentMonths(today)), [today]);
  const month = months[back];
  const entries = useQuery({
    ...myTimeEntriesQuery(businessId ?? '', month ?? '1970-01'),
    enabled: businessId !== null && month !== undefined,
  });
  const storeIds = useMemo(
    () => [...new Set((entries.data ?? []).map((entry) => entry.storeId))],
    [entries.data],
  );
  const zones = useQueries({
    queries: storeIds.map((storeId) => ({ ...storeQuery(businessId ?? '', storeId) })),
  });
  const zoneByStore = useMemo(
    () =>
      new Map(
        zones.flatMap((zone, index) =>
          zone.data && storeIds[index] !== undefined ? [[storeIds[index], zone.data.timezone]] : [],
        ),
      ),
    [zones, storeIds],
  );
  const zonesFailed = zones.some((zone) => zone.isError);
  const zonesReady = storeIds.every((id) => zoneByStore.has(id));

  const days = useMemo(
    () =>
      entries.data && zonesReady
        ? groupByDay(entries.data, (storeId) => zoneByStore.get(storeId) ?? 'UTC')
        : [],
    [entries.data, zonesReady, zoneByStore],
  );

  if (businessId === null) {
    return (
      <Screen edges={['bottom', 'left', 'right']} alignTop>
        <Text style={text.body}>{t('app:vacation.noBusiness')}</Text>
      </Screen>
    );
  }
  if (failed) {
    return (
      <Screen edges={['bottom', 'left', 'right']} alignTop>
        <Text style={text.error}>{t('errors:INTERNAL')}</Text>
        <Button label={t('common:retry')} variant="secondary" onPress={retry} />
      </Screen>
    );
  }
  if (today === undefined || month === undefined) {
    return (
      <Screen edges={['bottom', 'left', 'right']} alignTop>
        <ActivityIndicator color={colors.primary} accessibilityLabel={t('common:loading')} />
      </Screen>
    );
  }

  const switcher = (
    <View style={styles.header}>
      <View style={styles.switcher}>
        <Button
          label="‹"
          variant="secondary"
          disabled={back >= months.length - 1}
          onPress={() => {
            setBack(back + 1);
          }}
          testID="my-hours-previous"
        />
        <Text style={[text.title, styles.month]} accessibilityRole="header" testID="my-hours-month">
          {monthLabel(month, locale)}
        </Text>
        <Button
          label="›"
          variant="secondary"
          disabled={back === 0}
          onPress={() => {
            setBack(back - 1);
          }}
          testID="my-hours-next"
        />
      </View>
      {entries.data && zonesReady ? <Totals entries={entries.data} /> : null}
    </View>
  );

  const failedLoading = entries.isError || zonesFailed;
  const loading = !failedLoading && (entries.isPending || !zonesReady);

  return (
    <DaySections<MyTimeEntry>
      days={days.map((day) => ({ date: day.date, items: day.entries }))}
      today={today}
      keyOf={(entry) => entry.key}
      renderItem={(entry) => (
        <DayEntryRow
          entry={entry}
          timeZone={zoneByStore.get(entry.storeId) ?? 'UTC'}
          showStore={hasSeveralStores(entries.data ?? [])}
        />
      )}
      headingSuffix={(date) => {
        const day = days.find((candidate) => candidate.date === date);
        return day ? ` · ${formatHours(day.workedMinutes, locale)}` : null;
      }}
      refreshing={entries.isRefetching}
      onRefresh={() => void entries.refetch()}
      header={switcher}
      empty={
        failedLoading ? (
          <View style={styles.message}>
            <Text style={text.error} testID="my-hours-error">
              {errorMessage(t, entries.error)}
            </Text>
            <Button
              label={t('common:retry')}
              variant="secondary"
              onPress={() => void entries.refetch()}
            />
          </View>
        ) : loading ? (
          <ActivityIndicator color={colors.primary} accessibilityLabel={t('common:loading')} />
        ) : (
          <Text style={text.body} testID="my-hours-empty">
            {t('timeTracking:myHours.empty')}
          </Text>
        )
      }
    />
  );
}

function Totals({ entries }: { entries: readonly MyTimeEntry[] }) {
  const { t } = useTranslation(['timeTracking', 'app']);
  const locale = useLocale();
  const summary = monthSummary(entries);
  const locked = entries.some((entry) => entry.locked);
  return (
    <View style={styles.card} testID="my-hours-totals">
      <Row
        label={t('timeTracking:myHours.worked')}
        value={formatHours(summary.workedMinutes, locale)}
        strong
        testID="my-hours-worked"
      />
      {summary.approvedUnplannedMinutes > 0 ? (
        <Row
          label={t('app:myHours.approvedUnplanned')}
          value={formatHours(summary.approvedUnplannedMinutes, locale)}
        />
      ) : null}
      {summary.pendingUnplannedMinutes > 0 ? (
        <Row
          label={t('app:myHours.pendingUnplanned')}
          value={formatHours(summary.pendingUnplannedMinutes, locale)}
        />
      ) : null}
      {locked ? (
        <Text style={text.muted} testID="my-hours-locked">
          {t('app:myHours.locked')}
        </Text>
      ) : null}
    </View>
  );
}

function Row({
  label,
  value,
  strong = false,
  testID,
}: {
  label: string;
  value: string;
  strong?: boolean;
  testID?: string;
}) {
  return (
    <View style={styles.row} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={strong ? text.label : text.body}>{label}</Text>
      <Text style={strong ? text.label : text.body} testID={testID}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: space[3] },
  switcher: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[3],
  },
  month: { flex: 1, textAlign: 'center' },
  message: { gap: space[2] },
  card: {
    gap: space[2],
    padding: space[4],
    borderRadius: radius.card,
    backgroundColor: colors.bg,
    boxShadow: shadow.md,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: space[3] },
});
