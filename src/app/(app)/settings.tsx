import Constants from 'expo-constants';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';
import { Screen } from '@/components/screen';
import { text } from '@/theme';

export default function SettingsScreen() {
  const { t } = useTranslation(['account']);
  return (
    <Screen edges={['bottom', 'left', 'right']}>
      <Text style={text.muted} testID="settings-version">
        {t('account:appVersion', { version: Constants.expoConfig?.version ?? '' })}
      </Text>
    </Screen>
  );
}
