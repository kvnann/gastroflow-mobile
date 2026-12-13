import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { text } from '@/theme';

export default function NotFoundScreen() {
  const { t } = useTranslation('common');
  const router = useRouter();
  return (
    <Screen>
      <Text style={text.title} accessibilityRole="header">
        {t('notFound.title')}
      </Text>
      <Text style={text.body}>{t('notFound.description')}</Text>
      <Button
        label={t('notFound.home')}
        onPress={() => {
          router.replace('/');
        }}
        testID="not-found-home"
      />
    </Screen>
  );
}
