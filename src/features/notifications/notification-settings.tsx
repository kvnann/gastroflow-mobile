import type { NotificationPreferences } from '@kvnann/gastroflow-contracts';
import { useQuery } from '@tanstack/react-query';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { usePush } from '@/features/push/push-provider';
import { space, text } from '@/theme';
import { preferencesQuery, useSavePreferences } from './use-notifications';

const emailOptions = [
  ['fallback', 'emailFallback'],
  ['always', 'emailAlways'],
  ['never', 'emailNever'],
] as const;

/** Push status of this device, the account-wide push switch and when to send email; each change is saved at once. */
export function NotificationSettings() {
  const { t } = useTranslation(['notifications', 'app']);
  const push = usePush();
  const prefs = useQuery(preferencesQuery);
  const save = useSavePreferences();
  const current = prefs.data;
  const update = (next: NotificationPreferences): void => {
    save.mutate(next);
  };
  const deviceLabel =
    push.status === 'granted'
      ? t('app:push.statusOn')
      : push.status === 'unavailable'
        ? t('app:push.statusUnavailable')
        : t('app:push.statusOff');
  return (
    <View style={styles.group} testID="notification-settings">
      <Text style={text.label} accessibilityRole="header">
        {t('notifications:preferences.title')}
      </Text>
      <Text style={text.body} testID="push-status">
        {t('app:push.status')}: {deviceLabel}
      </Text>
      {push.status === 'undetermined' ? (
        <Button
          label={t('app:push.enable')}
          variant="secondary"
          onPress={() => void push.enable()}
          testID="push-enable-profile"
        />
      ) : null}
      {push.status === 'denied' ? (
        <Button
          label={t('app:push.openSettings')}
          variant="secondary"
          onPress={() => void Linking.openSettings()}
          testID="push-open-settings"
        />
      ) : null}
      {prefs.isError ? <ErrorText message={t('app:notificationPreferences.loadError')} /> : null}
      {current ? (
        <>
          <Button
            label={`${t('notifications:preferences.push')}: ${current.push ? t('app:push.statusOn') : t('app:push.statusOff')}`}
            variant="secondary"
            disabled={save.isPending}
            onPress={() => {
              update({ ...current, push: !current.push });
            }}
            testID="pref-push"
          />
          <Text style={text.muted}>{t('app:notificationPreferences.pushHint')}</Text>
          <Text style={text.label}>{t('notifications:preferences.email')}</Text>
          {emailOptions.map(([value, key]) => (
            <Button
              key={value}
              label={t(`notifications:preferences.${key}`)}
              variant="secondary"
              selected={current.email === value}
              disabled={save.isPending}
              onPress={() => {
                update({ ...current, email: value });
              }}
              testID={`pref-email-${value}`}
            />
          ))}
        </>
      ) : null}
      {save.isError ? (
        <ErrorText message={t('app:notificationPreferences.saveError')} testID="pref-error" />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ group: { gap: space[2] } });
