import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { kioskQueue } from '@/features/kiosk/kiosk-db';
import { useKioskMode } from '@/features/kiosk/kiosk-mode';
import { text } from '@/theme';

/** The server no longer knows this tablet. Its token is already gone; only pairing again helps. */
export default function RevokedScreen() {
  const { t } = useTranslation(['errors', 'app']);
  const router = useRouter();
  const { leave } = useKioskMode();
  const [pending, setPending] = useState(0);
  const [confirming, setConfirming] = useState(false);
  useEffect(() => {
    void kioskQueue()
      .then((queue) => queue.count())
      .then(setPending)
      .catch(() => undefined);
  }, []);
  return (
    <Screen>
      <Text style={text.title} accessibilityRole="header">
        {t('app:kiosk.revoked.title')}
      </Text>
      <Text style={text.body}>{t('errors:KIOSK_DEVICE_REVOKED')}</Text>
      {pending > 0 ? (
        <Text style={text.body} testID="kiosk-revoked-pending">
          {t('app:kiosk.revoked.pending', { count: pending })}
        </Text>
      ) : null}
      <Button
        label={t('app:kiosk.revoked.repair')}
        onPress={() => {
          router.push('/kiosk-pair');
        }}
        testID="kiosk-repair"
      />
      {confirming ? (
        <>
          <Text style={text.body}>{t('app:kiosk.exit.discard', { count: pending })}</Text>
          <Button
            label={t('app:kiosk.revoked.exitConfirm')}
            variant="secondary"
            onPress={() => void leave()}
            testID="kiosk-revoked-exit-confirm"
          />
        </>
      ) : (
        <Button
          label={t('app:kiosk.revoked.exit')}
          variant="link"
          onPress={() => {
            // Nothing is lost by accident: with events waiting the second tap is an explicit confirm.
            if (pending === 0) void leave();
            else setConfirming(true);
          }}
          testID="kiosk-revoked-exit"
        />
      )}
    </Screen>
  );
}
