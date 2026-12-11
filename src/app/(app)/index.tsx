import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { useSession } from '@/features/session/use-session';
import { text } from '@/theme';

export default function HomeScreen() {
  const { t } = useTranslation(['home', 'nav']);
  const { state } = useSession();
  const router = useRouter();
  const firstName = state.status === 'authenticated' ? state.me.firstName : '';
  return (
    <Screen edges={['bottom', 'left', 'right']}>
      <Text style={text.title} accessibilityRole="header" testID="home-greeting">
        {t('home:greeting', { firstName })}
      </Text>
      <Text style={text.body} testID="home-empty">
        {t('home:empty')}
      </Text>
      <Button
        label={t('nav:account')}
        variant="secondary"
        onPress={() => {
          router.push('/settings');
        }}
        testID="home-settings"
      />
    </Screen>
  );
}
