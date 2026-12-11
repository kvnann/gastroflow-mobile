import { Redirect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { useSession } from '@/features/session/use-session';
import { text } from '@/theme';

export default function OfflineScreen() {
  const { t } = useTranslation(['common', 'nav', 'app']);
  const { state, retry, signOut } = useSession();
  if (state.status === 'authenticated') return <Redirect href="/" />;
  if (state.status === 'anonymous') return <Redirect href="/login" />;
  const retrying = state.status === 'offline' && state.retrying === true;
  return (
    <Screen>
      <Text style={text.title} accessibilityRole="header">
        {t('common:offline.title')}
      </Text>
      <Text style={text.body}>{t('common:offline.description')}</Text>
      <Button
        label={retrying ? t('app:reconnecting') : t('common:retry')}
        loading={retrying}
        onPress={() => void retry()}
        testID="offline-retry"
      />
      <Button
        label={t('nav:logout')}
        variant="link"
        onPress={() => void signOut()}
        testID="offline-logout"
      />
    </Screen>
  );
}
