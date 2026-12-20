import type { Absence } from '@kvnann/gastroflow-contracts';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { errorMessage } from '@/features/auth/auth-errors';
import { formatShortDate } from '@/features/shifts/format';
import { useLocale } from '@/lib/use-locale';
import { colors, radius, space, text } from '@/theme';
import { formatDays } from './days-format';

/** One of the person's own absences with its status; requested ones can be withdrawn. */
export function MyAbsenceRow({
  absence,
  busy,
  error,
  onWithdraw,
}: {
  absence: Absence;
  busy: boolean;
  error: unknown;
  onWithdraw: () => void;
}) {
  const { t } = useTranslation(['absences', 'errors']);
  const locale = useLocale();
  const range =
    absence.from === absence.to
      ? formatShortDate(absence.from, locale)
      : `${formatShortDate(absence.from, locale)} – ${formatShortDate(absence.to, locale)}`;
  const days =
    absence.vacationDays === null ? '' : ` · ${formatDays(absence.vacationDays, locale)}`;
  return (
    <View style={styles.row} testID={`absence-${absence.id}`}>
      <Text style={text.label}>
        {absence.type === null ? t('absences:type.hidden') : t(`absences:type.${absence.type}`)}
        {` · ${range}${days}`}
      </Text>
      <Text style={text.muted}>{t(`absences:status.${absence.status}`)}</Text>
      {absence.decisionReason ? <Text style={text.muted}>{absence.decisionReason}</Text> : null}
      <ErrorText
        message={error ? errorMessage(t, error) : null}
        testID={`absence-${absence.id}-error`}
      />
      {absence.status === 'requested' ? (
        <Button
          label={t('absences:dialog.withdraw')}
          variant="secondary"
          loading={busy}
          onPress={onWithdraw}
          testID={`absence-${absence.id}-withdraw`}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: space[1],
    padding: space[3],
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
});
