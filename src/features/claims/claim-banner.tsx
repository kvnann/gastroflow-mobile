import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { ErrorText } from '@/components/error-text';
import { formatViolation } from '@/features/shifts/violations';
import { useLocale } from '@/lib/use-locale';
import { colors, radius, space, text } from '@/theme';
import type { ClaimOutcome } from './claim-state';

/**
 * Result of the last claim action. It lives on the screen, not on the card, because a lost race
 * or a taken shift removes the card from the refreshed list.
 */
export function ClaimBanner({ outcome }: { outcome: ClaimOutcome | null }) {
  const { t } = useTranslation(['shifts', 'app', 'errors']);
  const locale = useLocale();
  if (!outcome) return null;
  return (
    <View style={styles.banner} testID="claim-outcome">
      {outcome.kind === 'error' ? (
        <ErrorText message={t(outcome.messageKey)} testID="claim-outcome-error" />
      ) : (
        <Text style={text.label} accessibilityLiveRegion="polite" testID="claim-outcome-success">
          {t(outcome.messageKey)}
        </Text>
      )}
      {outcome.violations.map((violation, index) => (
        <Text key={violation.code + String(index)} style={text.muted}>
          {formatViolation(t, violation, locale)}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    gap: space[1],
    padding: space[3],
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
});
