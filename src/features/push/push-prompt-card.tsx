import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/button';
import { colors, radius, space, text } from '@/theme';
import { usePush } from './push-provider';

/** One-time, explained request for the notification permission; the system prompt only follows a tap on "turn on". */
export function PushPromptCard() {
  const { t } = useTranslation('app');
  const { promptDue, enable, dismissPrompt } = usePush();
  if (!promptDue) return null;
  return (
    <View style={styles.card} testID="push-prompt">
      <Text style={text.label} accessibilityRole="header">
        {t('push.promptTitle')}
      </Text>
      <Text style={text.body}>{t('push.promptDescription')}</Text>
      <Button label={t('push.enable')} onPress={() => void enable()} testID="push-enable" />
      <Button
        label={t('push.later')}
        variant="link"
        onPress={dismissPrompt}
        testID="push-dismiss"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space[2],
    padding: space[4],
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
});
