import type { VacationBalance } from '@kvnann/gastroflow-contracts';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, shadow, space, text } from '@/theme';
import { useLocale } from '@/lib/use-locale';
import { balanceLines } from './balance-format';

/** The year's vacation balance as computed by the server; remaining days are set apart. */
export function BalanceCard({ balance }: { balance: VacationBalance }) {
  const { t } = useTranslation(['absences']);
  const locale = useLocale();
  const { rows, carryOverNote } = balanceLines(balance, t, locale);
  return (
    <View style={styles.card} testID="balance-card">
      <Text style={text.title} accessibilityRole="header">
        {t('absences:balance.title')} · {t('absences:balance.year', { year: balance.year })}
      </Text>
      {rows.map((row) => (
        <View
          key={row.key}
          style={styles.row}
          accessible
          accessibilityLabel={`${row.label}: ${row.value}`}
        >
          <Text style={row.key === 'remaining' ? text.label : text.body}>{row.label}</Text>
          <Text
            style={row.key === 'remaining' ? text.label : text.body}
            testID={`balance-${row.key}`}
          >
            {row.value}
          </Text>
        </View>
      ))}
      {carryOverNote === null ? null : (
        <Text style={text.muted} testID="balance-carry-over-note">
          {carryOverNote}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space[2],
    padding: space[4],
    borderRadius: radius.card,
    backgroundColor: colors.bg,
    boxShadow: shadow.md,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: space[3] },
});
