import { endpoints, type Locale } from '@kvnann/gastroflow-contracts';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { Screen } from '@/components/screen';
import { errorMessage } from '@/features/auth/auth-errors';
import { NotificationSettings } from '@/features/notifications/notification-settings';
import { useAppContext } from '@/features/context/context-provider';
import { useSession } from '@/features/session/use-session';
import { getConfig } from '@/config';
import { api } from '@/lib/api';
import { setLocale } from '@/lib/i18n';
import { space, text } from '@/theme';

const locales: readonly Locale[] = ['de', 'en'];

export default function ProfileScreen() {
  const { t, i18n } = useTranslation(['common', 'account', 'nav', 'home']);
  const router = useRouter();
  const { state, signOut, applyMe } = useSession();
  const { membership } = useAppContext();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const me = state.status === 'authenticated' ? state.me : null;
  const { webUrl } = getConfig();

  const changeLocale = async (locale: Locale): Promise<void> => {
    if (locale === i18n.language) return;
    setError(null);
    setSaving(true);
    try {
      // Profile first: the language only changes in the UI once the server has stored it.
      const updated = applyMe(await api.call(endpoints.me.update, { body: { locale } }));
      if (updated) await setLocale(locale);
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
          <Text style={text.body} testID="profile-name">
            {me.firstName} {me.lastName}
          </Text>
          <Text style={text.muted} testID="profile-email">
            {me.email}
          </Text>
        </View>
      ) : null}
      {membership ? (
        <View style={styles.group}>
          <Text style={text.muted}>{membership.business.displayName}</Text>
          <Text style={text.title} testID="profile-clock-code">
            {t('account:clockCode', { code: membership.clockCode })}
          </Text>
          <Text style={text.label}>{t('account:pin.title')}</Text>
          <Text style={text.body} testID="profile-pin-status">
            {membership.hasPin ? t('account:pin.statusSet') : t('account:pin.statusNotSet')}
          </Text>
          <Button
            label={membership.hasPin ? t('account:pin.change') : t('account:pin.set')}
            variant="secondary"
            onPress={() => {
              router.push('/set-pin');
            }}
            testID="profile-set-pin"
          />
        </View>
      ) : null}
      <View style={styles.group}>
        <Text style={text.label}>{t('common:language')}</Text>
        {locales.map((locale) => (
          <Button
            key={locale}
            label={t(`common:languages.${locale}`)}
            variant="secondary"
            selected={i18n.language === locale}
            disabled={saving}
            onPress={() => void changeLocale(locale)}
            testID={`profile-language-${locale}`}
          />
        ))}
        <ErrorText message={error} testID="profile-error" />
      </View>
      <NotificationSettings />
      {webUrl === undefined ? null : (
        <Text style={text.muted} testID="profile-web-note">
          {t('home:manageOnWeb', { url: webUrl })}
        </Text>
      )}
      <Button
        label={t('nav:logout')}
        variant="secondary"
        loading={leaving}
        onPress={() => void logout()}
        testID="profile-logout"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: space[2] },
});
