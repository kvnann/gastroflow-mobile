import { ApiError, endpoints, kioskPairRequestSchema } from '@kvnann/gastroflow-contracts';
import { useRouter } from 'expo-router';
import { use, useState } from 'react';
import type { KioskDeviceContext } from '@kvnann/gastroflow-contracts';
import { useTranslation } from 'react-i18next';
import { Platform, Text } from 'react-native';
import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { errorMessage } from '@/features/auth/auth-errors';
import { clearKioskData, kioskQueue } from '@/features/kiosk/kiosk-db';
import { kioskApi } from '@/features/kiosk/kiosk-instances';
import { useKioskMode } from '@/features/kiosk/kiosk-mode';
import { needsQueueDecision } from '@/features/kiosk/unpair-flow';
import { SessionContext } from '@/features/session/use-session';
import { text } from '@/theme';

/** Exchanges the manager's six-digit code for the device token and turns this phone into the store's time clock. */
export default function KioskPairScreen() {
  const { t } = useTranslation(['kiosk', 'app', 'common', 'errors']);
  const router = useRouter();
  const { state, enter } = useKioskMode();
  // Absent on a revoked tablet, which runs without session providers.
  const session = use(SessionContext);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  /** A pairing whose store differs from the one the waiting events belong to. */
  const [clash, setClash] = useState<{
    token: string;
    device: KioskDeviceContext;
    count: number;
  } | null>(null);

  const submit = async (): Promise<void> => {
    if (submitting) return;
    const body = kioskPairRequestSchema.safeParse({
      code,
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
    });
    if (!body.success) {
      setError(t('kiosk:pairing.invalid'));
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const paired = await kioskApi.call(endpoints.kiosk.pair, { body: body.data });
      // A store tablet is not someone's phone: the worker session ends before the tablet locks in.
      if (session !== null) await session.signOut();
      const count = await kioskQueue()
        .then((queue) => queue.count())
        .catch(() => 0);
      const previous = state.status === 'revoked' ? state.device : null;
      if (needsQueueDecision(previous, paired.device, count)) {
        setClash({ token: paired.deviceToken, device: paired.device, count });
        setSubmitting(false);
        return;
      }
      await enter(paired.deviceToken, paired.device);
    } catch (caught) {
      setError(
        caught instanceof ApiError && caught.code === 'KIOSK_PAIRING_INVALID'
          ? t('kiosk:pairing.invalid')
          : errorMessage(t, caught),
      );
      setSubmitting(false);
    }
  };

  if (clash !== null) {
    return (
      <Screen alignTop>
        <Text style={text.body} testID="kiosk-pair-clash">
          {t('app:kiosk.pairing.otherStore', { count: clash.count })}
        </Text>
        <Button
          label={t('app:kiosk.pairing.otherStoreConfirm')}
          onPress={() => {
            void (async () => {
              await clearKioskData({ queue: true }).catch(() => undefined);
              await enter(clash.token, clash.device);
            })();
          }}
          testID="kiosk-pair-clash-confirm"
        />
      </Screen>
    );
  }

  return (
    <Screen alignTop>
      <Text style={text.title} accessibilityRole="header">
        {t('kiosk:pairing.title')}
      </Text>
      <Text style={text.body}>{t('kiosk:pairing.hint')}</Text>
      <TextField
        label={t('app:kiosk.pairing.code')}
        value={code}
        onChangeText={(value) => {
          setCode(value.replace(/\D/g, ''));
        }}
        keyboardType="number-pad"
        maxLength={6}
        autoComplete="off"
        autoCorrect={false}
        autoFocus
        returnKeyType="go"
        onSubmitEditing={() => void submit()}
        testID="kiosk-pair-code"
      />
      <ErrorText message={error} testID="kiosk-pair-error" />
      <Button
        label={t('kiosk:pairing.submit')}
        loading={submitting}
        disabled={code.length !== 6}
        onPress={() => void submit()}
        testID="kiosk-pair-submit"
      />
      {state.status === 'worker' ? (
        <Button
          label={t('app:kiosk.pairing.back')}
          variant="link"
          onPress={() => {
            router.back();
          }}
          testID="kiosk-pair-back"
        />
      ) : null}
    </Screen>
  );
}
