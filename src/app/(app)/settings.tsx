import { endpoints, type Locale } from '@kvnann/gastroflow-contracts';
import Constants from 'expo-constants';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { Screen } from '@/components/screen';
import { errorMessage } from '@/features/auth/auth-errors';
import { useSession } from '@/features/session/use-session';
import { api } from '@/lib/api';
import { setLocale } from '@/lib/i18n';
import { space, text } from '@/theme';

const locales: readonly Locale[] = ['de', 'en'];

export default function SettingsScreen() {
  const { t, i18n } = useTranslation(['common', 'account', 'nav']);
  const { state, signOut, applyMe } = useSession();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const me = state.status === 'authenticated' ? state.me : null;

  const changeLocale = async (locale: Locale): Promise<void> => {
    if (locale === i18n.language) return;
    setError(null);
    setSaving(true);
    try {
      // Profile first: the language only changes in the UI once the server has stored it.
      applyMe(await api.call(endpoints.me.update, { body: { locale } }));
      await setLocale(locale);
    } catch (caught) {
      setError(errorMessage(t, caught));
    } finally {
      setSaving(false);
    }
  };

  const logout = async (): Promise<void> => {
    setLeaving(true);
    try {
      await signOut();
    } finally {
      setLeaving(false);
    }
  };

  return (
    <Screen edges={['bottom', 'left', 'right']}>
      {me ? (
        <View style={styles.group}>
          <Text style={text.label}>{t('account:profile.title')}</Text>
          <Text style={text.body} testID="settings-name">
            {me.firstName} {me.lastName}
          </Text>
          <Text style={text.muted} testID="settings-email">
            {me.email}
          </Text>
        </View>
      ) : null}
      <View style={styles.group} accessibilityRole="radiogroup">
        <Text style={text.label}>{t('common:language')}</Text>
        {locales.map((locale) => (
          <Button
            key={locale}
            label={t(`common:languages.${locale}`)}
            variant="secondary"
            selected={i18n.language === locale}
            disabled={saving}
            onPress={() => void changeLocale(locale)}
            testID={`settings-language-${locale}`}
          />
        ))}
        <ErrorText message={error} testID="settings-error" />
      </View>
      <Text style={text.muted} testID="settings-version">
        {t('account:appVersion', { version: Constants.expoConfig?.version ?? '' })}
      </Text>
      <Button
        label={t('nav:logout')}
        variant="secondary"
        loading={leaving}
        onPress={() => void logout()}
        testID="settings-logout"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: space[2] },
});
