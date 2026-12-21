import type { MyTimeEntry } from '@kvnann/gastroflow-contracts';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { useLocale } from '@/lib/use-locale';
import { colors, radius, shadow, space, text } from '@/theme';
import { formatEntryTimes, formatHours } from './my-hours-format';

/** One clocked session: times, worked and break time, flags, the correction mark and unplanned status. */
export function DayEntryRow({
  entry,
  timeZone,
  showStore,
}: {
  entry: MyTimeEntry;
  timeZone: string;
  showStore: boolean;
}) {
  const { t } = useTranslation(['timeTracking', 'app']);
  const locale = useLocale();
  const unplanned = entry.unplanned;
  const unplannedLine =
    unplanned.status === 'none'
      ? null
      : `${t('timeTracking:unplanned.title')}: ${t(`timeTracking:unplanned.${unplanned.status}`)} (${t('timeTracking:unplanned.minutes', { minutes: entry.unplannedMinutes })})`;
  const notes = [
    ...(entry.corrected ? [t('timeTracking:entry.corrected')] : []),
    ...entry.flags.map((flag) => t(`timeTracking:flags.${flag}`)),
  ];
  return (
    <View style={styles.card} accessible testID={`my-hours-entry-${entry.key}`}>
      {showStore ? <Text style={text.label}>{entry.storeName}</Text> : null}
      <View style={styles.line}>
        <Text style={styles.times}>
          {formatEntryTimes(entry, timeZone, t('timeTracking:entry.open'))}
        </Text>
        <Text style={text.label}>{formatHours(entry.workedMinutes, locale)}</Text>
      </View>
      {entry.breakMinutes > 0 ? (
        <Text style={text.muted}>
          {t('timeTracking:entry.breaks')}: {formatHours(entry.breakMinutes, locale)}
        </Text>
      ) : null}
      {unplannedLine === null ? null : <Text style={text.muted}>{unplannedLine}</Text>}
      {notes.map((note) => (
        <Text key={note} style={styles.note}>
          {note}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space[1],
    padding: space[4],
    borderRadius: radius.card,
    backgroundColor: colors.bg,
    boxShadow: shadow.md,
  },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: space[3] },
  times: { ...text.body, fontWeight: '600' },
  note: { ...text.muted, color: colors.warning },
});
