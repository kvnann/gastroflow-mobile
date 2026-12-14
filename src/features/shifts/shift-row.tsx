import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocale } from '@/lib/use-locale';
import { colors, minTouchSize, radius, space, text } from '@/theme';
import { formatHours, formatShiftTimes, shiftMinutes } from './format';

export type ShiftTone = 'default' | 'own' | 'open';

interface ShiftRowProps {
  shift: { startTime: string; endTime: string; startsAt: string; endsAt: string };
  /** What the row is about: the store (own shifts) or the person (store plan). */
  title: string;
  tone?: ShiftTone;
  /** Text of the tag marking a shift workers cannot see yet; omitted for published shifts. */
  draftLabel?: string | undefined;
  onPress: () => void;
  testID?: string;
}

/** One shift in a day section: times and duration, plus who or where. */
export function ShiftRow({
  shift,
  title,
  tone = 'default',
  draftLabel,
  onPress,
  testID,
}: ShiftRowProps) {
  const locale = useLocale();
  const times = formatShiftTimes(shift);
  const hours = formatHours(shiftMinutes(shift), locale);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${times}, ${hours}, ${title}${draftLabel === undefined ? '' : `, ${draftLabel}`}`}
      onPress={onPress}
      testID={testID}
      style={[styles.row, tone === 'own' && styles.own, tone === 'open' && styles.open]}
    >
      <View style={styles.main}>
        <Text style={tone === 'own' ? text.title : text.label}>{times}</Text>
        <Text style={text.body}>{title}</Text>
        {draftLabel === undefined ? null : (
          <Text style={text.muted} testID={testID === undefined ? undefined : `${testID}-draft`}>
            {draftLabel}
          </Text>
        )}
      </View>
      <Text style={text.muted}>{hours}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: minTouchSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[3],
    padding: space[3],
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.bg,
  },
  own: { borderColor: colors.primary, borderWidth: 2 },
  open: {
    backgroundColor: colors.openShift,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
  },
  main: { flex: 1, gap: space[1] },
});
