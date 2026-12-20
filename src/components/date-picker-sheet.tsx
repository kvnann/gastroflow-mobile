import { Ionicons } from '@expo/vector-icons';
import type { Locale } from '@kvnann/gastroflow-i18n';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Sheet } from '@/components/sheet';
import { addMonths, monthGrid, monthOf } from '@/features/shifts/month-grid';
import { formatDayMonth } from '@/features/shifts/format';
import { useLocale } from '@/lib/use-locale';
import { colors, font, minTouchSize, radius } from '@/theme';

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;

function utcDate(date: string): number {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

function monthLabel(month: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(utcDate(`${month}-01`));
}

function fullDate(date: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeZone: 'UTC' }).format(
    utcDate(date),
  );
}

/** A month grid in the bottom sheet; any day can be picked, past ones included. */
export function DatePickerSheet({
  visible,
  title,
  value,
  today,
  onSelect,
  onClose,
  testID,
}: {
  visible: boolean;
  title: string;
  /** The day shown as selected, `YYYY-MM-DD`. */
  value: string;
  /** The store's own day, ringed in the grid. */
  today: string;
  onSelect: (date: string) => void;
  onClose: () => void;
  testID?: string;
}) {
  const { t } = useTranslation(['app', 'scheduling']);
  const locale = useLocale();
  const [month, setMonth] = useState(() => monthOf(value));
  const [shown, setShown] = useState(visible);
  // Opening the sheet again starts at the month of the day it edits.
  if (visible !== shown) {
    setShown(visible);
    if (visible) setMonth(monthOf(value));
  }
  const cells = monthGrid(month);
  const rows = Array.from({ length: 6 }, (_, row) => cells.slice(row * 7, row * 7 + 7));

  return (
    <Sheet visible={visible} title={title} onClose={onClose} {...(testID ? { testID } : {})}>
      <View style={styles.monthBar}>
        <MonthArrow
          icon="chevron-back"
          label={t('app:datePicker.previousMonth')}
          onPress={() => {
            setMonth(addMonths(month, -1));
          }}
          testID={`${testID ?? 'date-picker'}-previous-month`}
        />
        <Text
          style={styles.month}
          accessibilityRole="header"
          testID={`${testID ?? 'date-picker'}-month`}
        >
          {monthLabel(month, locale)}
        </Text>
        <MonthArrow
          icon="chevron-forward"
          label={t('app:datePicker.nextMonth')}
          onPress={() => {
            setMonth(addMonths(month, 1));
          }}
          testID={`${testID ?? 'date-picker'}-next-month`}
        />
      </View>
      <View style={styles.weekdays}>
        {WEEKDAYS.map((weekday) => (
          <Text key={weekday} style={[styles.weekday, styles.cell]}>
            {t(`scheduling:weekdaysShort.${String(weekday)}`).slice(0, 2)}
          </Text>
        ))}
      </View>
      {rows.map((row, index) => (
        <View key={index} style={styles.week}>
          {row.map((date, column) =>
            date === null ? (
              <View key={column} style={styles.cell} />
            ) : (
              <Pressable
                key={date}
                onPress={() => {
                  onSelect(date);
                }}
                accessibilityRole="button"
                accessibilityLabel={fullDate(date, locale)}
                accessibilityState={{ selected: date === value }}
                testID={`${testID ?? 'date-picker'}-day-${date}`}
                style={({ pressed }) => [
                  styles.cell,
                  styles.day,
                  date === today && styles.today,
                  date === value && styles.selected,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.dayText, date === value && styles.selectedText]}>
                  {formatDayMonth(date, locale)}
                </Text>
              </Pressable>
            ),
          )}
        </View>
      ))}
    </Sheet>
  );
}

function MonthArrow({
  icon,
  label,
  onPress,
  testID,
}: {
  icon: 'chevron-back' | 'chevron-forward';
  label: string;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.arrow, pressed && styles.pressed]}
      testID={testID}
    >
      <Ionicons name={icon} size={24} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  monthBar: { flexDirection: 'row', alignItems: 'center' },
  month: {
    flex: 1,
    textAlign: 'center',
    color: colors.text,
    fontSize: font.size.md,
    fontWeight: '600',
  },
  arrow: {
    width: minTouchSize,
    height: minTouchSize,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekdays: { flexDirection: 'row' },
  week: { flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  weekday: { color: colors.textMuted, fontSize: font.size.xs },
  day: { minHeight: minTouchSize, borderRadius: radius.md },
  today: { borderWidth: 1, borderColor: colors.primary },
  selected: { backgroundColor: colors.primary },
  pressed: { opacity: 0.6 },
  dayText: { color: colors.text, fontSize: font.size.sm },
  selectedText: { color: colors.primaryText, fontWeight: '600' },
});
