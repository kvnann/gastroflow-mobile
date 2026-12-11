import { Redirect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { useSession } from '@/features/session/use-session';
import { text } from '@/theme';

export default function OfflineScreen() {
  const { t } = useTranslation('common');
  const { state, retry } = useSession();
  if (state.status === 'authenticated') return <Redirect href="/" />;
  if (state.status === 'anonymous') return <Redirect href="/login" />;
  const retrying = state.status === 'offline' && state.retrying === true;
  return (
    <Screen>
      <Text style={text.title} accessibilityRole="header">
        {t('offline.title')}
      </Text>
      <Text style={text.body}>{t('offline.description')}</Text>
      <Button
        label={retrying ? t('loading') : t('retry')}
        loading={retrying}
        onPress={() => void retry()}
        testID="offline-retry"
      />
    </Screen>
  );
}
