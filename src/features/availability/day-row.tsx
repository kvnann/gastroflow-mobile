import type { AvailabilityDay } from '@kvnann/gastroflow-contracts';
import { isoWeekday } from '@kvnann/gastroflow-domain';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/button';
import { formatDayMonth, formatShiftTimes } from '@/features/shifts/format';
import { useLocale } from '@/lib/use-locale';
import { colors, minTouchSize, radius, space, text } from '@/theme';
import type { DayKind } from './availability-form-state';

const KINDS: readonly DayKind[] = ['available', 'unavailable', 'vacation'];

/** One day of the form: its kind as a segmented control and, for available days, the time ranges. */
export function DayRow({
  day,
  readOnly,
  onKind,
  onAddRange,
  onRemoveRange,
}: {
  day: AvailabilityDay;
  readOnly: boolean;
  onKind: (kind: DayKind) => void;
  onAddRange: () => void;
  onRemoveRange: (index: number) => void;
}) {
  const { t } = useTranslation(['availability', 'scheduling', 'app']);
  const locale = useLocale();
  const title = `${t(`scheduling:weekdaysShort.${String(isoWeekday(day.date))}`)} ${formatDayMonth(day.date, locale)}`;
  return (
    <View style={styles.card} testID={`day-${day.date}`}>
      <Text style={text.title} accessibilityRole="header">
        {title}
      </Text>
      <View style={styles.kinds}>
        {KINDS.map((kind) => (
          <View key={kind} style={styles.kind}>
            <Button
              label={t(`availability:form.kind.${kind}`)}
              variant="secondary"
              selected={day.kind === kind}
              disabled={readOnly}
              onPress={() => {
                onKind(kind);
              }}
              testID={`day-${day.date}-${kind}`}
            />
          </View>
        ))}
      </View>
      {day.kind === 'available' ? (
        <View style={styles.ranges}>
          {day.ranges.length === 0 ? (
            <Text style={text.muted}>{t('availability:form.wholeDay')}</Text>
          ) : (
            day.ranges.map((range, index) => (
              <View key={`${range.startTime}-${range.endTime}`} style={styles.range}>
                <Text style={text.body}>{formatShiftTimes(range)}</Text>
                {readOnly ? null : (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${t('availability:form.removeRange')} ${formatShiftTimes(range)}`}
                    onPress={() => {
                      onRemoveRange(index);
                    }}
                    style={styles.remove}
                    testID={`day-${day.date}-remove-${String(index)}`}
                  >
                    <Text style={text.label}>{t('availability:form.removeRange')}</Text>
                  </Pressable>
                )}
              </View>
            ))
          )}
          {readOnly || day.ranges.length >= 3 ? null : (
            <Button
              label={t('availability:form.addRange')}
              variant="link"
              onPress={onAddRange}
              testID={`day-${day.date}-add-range`}
            />
          )}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space[2],
    padding: space[3],
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  kinds: { flexDirection: 'row', gap: space[2] },
  kind: { flex: 1 },
  ranges: { gap: space[1] },
  range: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  remove: { minHeight: minTouchSize, justifyContent: 'center' },
});
