import { addDays, isoWeekStart } from '@kvnann/gastroflow-domain';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/button';
import { DatePickerSheet } from '@/components/date-picker-sheet';
import { Screen } from '@/components/screen';
import { errorMessage } from '@/features/auth/auth-errors';
import { useAppContext } from '@/features/context/context-provider';
import { formatDayMonth, formatWeekRange } from '@/features/shifts/format';
import { myShiftsRange } from '@/features/shifts/my-shifts-range';
import { myShiftsQuery } from '@/features/shifts/shift-queries';
import { OwnShiftList } from '@/features/shifts/own-shift-list';
import { useStoreToday } from '@/features/shifts/use-store-today';
import { useLocale } from '@/lib/use-locale';
import { usePullToRefresh } from '@/lib/use-pull-to-refresh';
import { colors, font, minTouchSize, radius, space, text } from '@/theme';

/** Weeks of own shifts shown ahead until the range is changed. */
const WEEKS_AHEAD = 4;

export default function MyShiftsScreen() {
  const { t } = useTranslation(['shifts', 'common', 'errors', 'app']);
  const refresh = usePullToRefresh();
  const locale = useLocale();
  const { membership } = useAppContext();
  const { businessId, today, failed, retry } = useStoreToday();
  const [picked, setPicked] = useState<{ from: string; to: string } | null>(null);
  const [picking, setPicking] = useState<'from' | 'to' | null>(null);
  const multiStore = (membership?.stores.filter((s) => s.status === 'active').length ?? 0) > 1;
  const defaultTo = today === undefined ? undefined : addDays(today, WEEKS_AHEAD * 7 - 1);
  const from = picked?.from ?? today;
  const to = picked?.to ?? defaultTo;
  const range = from === undefined || to === undefined ? null : myShiftsRange(from, to);
  const shifts = useQuery({
    ...myShiftsQuery(businessId ?? '', range ?? { from: '', to: '' }),
    enabled: businessId !== null && range !== null,
    placeholderData: keepPreviousData,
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
  if (
    today === undefined ||
    from === undefined ||
    to === undefined ||
    range === null ||
    shifts.isPending
  ) {
    return (
      <Screen edges={['bottom', 'left', 'right']}>
        <ActivityIndicator color={colors.primary} accessibilityLabel={t('common:loading')} />
      </Screen>
    );
  }

  const isDefault = from === today && to === defaultTo;
  const currentWeek = isoWeekStart(today);

  return (
    <Screen edges={['bottom', 'left', 'right']} refreshControl={refresh.refreshControl} alignTop>
      <View style={styles.filter}>
        <FilterField
          label={t('app:shifts.filter.from')}
          value={`${formatDayMonth(from, locale)} ${from.slice(0, 4)}`}
          onPress={() => {
            setPicking('from');
          }}
          testID="my-shifts-from"
        />
        <FilterField
          label={t('app:shifts.filter.to')}
          value={`${formatDayMonth(to, locale)} ${to.slice(0, 4)}`}
          onPress={() => {
            setPicking('to');
          }}
          testID="my-shifts-to"
        />
      </View>
      {isDefault ? null : (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setPicked(null);
          }}
          style={({ pressed }) => [styles.reset, pressed && styles.pressed]}
          testID="my-shifts-reset"
        >
          <Text style={styles.resetText}>{t('app:shifts.filter.reset')}</Text>
        </Pressable>
      )}
      {range.clamped ? (
        <Text style={text.muted} testID="my-shifts-clamped">
          {t('app:shifts.filter.clamped')}
        </Text>
      ) : null}
      {shifts.data.length === 0 ? (
        <Text style={text.body} testID="my-shifts-empty">
          {t('shifts:myShifts.empty')}
        </Text>
      ) : null}
      {range.weekStarts.map((weekStart) => {
        const week = shifts.data.filter(
          (shift) => shift.date >= weekStart && shift.date <= addDays(weekStart, 6),
        );
        return (
          <View key={weekStart} style={styles.week}>
            <Text
              style={[styles.weekHeader, weekStart === currentWeek && styles.currentWeek]}
              accessibilityRole="header"
              testID={`my-shift-week-${weekStart}`}
            >
              {formatWeekRange(weekStart, locale)}
            </Text>
            {week.length === 0 ? (
              <Text style={text.muted} testID={`my-shift-none-${weekStart}`}>
                {t('app:shifts.noWork')}
              </Text>
            ) : (
              <OwnShiftList
                shifts={week}
                today={today}
                businessId={businessId ?? ''}
                showStore={multiStore}
                testID={`my-shift-${weekStart}`}
              />
            )}
          </View>
        );
      })}
      <DatePickerSheet
        visible={picking !== null}
        title={t(picking === 'to' ? 'app:shifts.filter.to' : 'app:shifts.filter.from')}
        value={picking === 'to' ? to : from}
        today={today}
        onSelect={(date) => {
          setPicked(
            picking === 'to' ? { from, to: date } : { from: date, to: date > to ? date : to },
          );
          setPicking(null);
        }}
        onClose={() => {
          setPicking(null);
        }}
        testID="my-shifts-picker"
      />
    </Screen>
  );
}

function FilterField({
  label,
  value,
  onPress,
  testID,
}: {
  label: string;
  value: string;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${value}`}
      onPress={onPress}
      style={({ pressed }) => [styles.field, pressed && styles.pressed]}
      testID={testID}
    >
      <Text style={styles.fieldLabel}>{label}</Text>
      <Text style={styles.fieldValue}>{value}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  filter: { flexDirection: 'row', gap: space[3] },
  field: {
    flex: 1,
    minHeight: minTouchSize,
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: space[4],
    paddingVertical: space[2],
    borderRadius: radius.card,
    backgroundColor: colors.bg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  fieldLabel: { color: colors.textMuted, fontSize: font.size.xs },
  fieldValue: { color: colors.text, fontSize: font.size.md, fontWeight: '600' },
  reset: { minHeight: minTouchSize, justifyContent: 'center' },
  resetText: { color: colors.primary, fontSize: font.size.sm, fontWeight: '500' },
  pressed: { opacity: 0.6 },
  week: { gap: space[2] },
  weekHeader: { color: colors.textMuted, fontSize: font.size.sm, fontWeight: '600' },
  currentWeek: { color: colors.primary },
});
