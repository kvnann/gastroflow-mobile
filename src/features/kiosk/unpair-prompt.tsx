import { ApiError, endpoints } from '@kvnann/gastroflow-contracts';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';
import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { Sheet } from '@/components/sheet';
import { TextField } from '@/components/text-field';
import { isDeviceRevoked, kioskErrorMessage } from './kiosk-errors';
import { CLOCK_CODE_MAX_DIGITS, PIN_DIGITS } from './kiosk-constants';
import { kioskApi } from './kiosk-instances';
import { useKioskMode } from './kiosk-mode';
import { text } from '@/theme';

/**
 * Manager code and PIN to leave kiosk mode. The server decides (`time_tracking: edit`); the
 * tablet refuses first while clock events are still waiting, because unpairing would strand them.
 */
export function UnpairPrompt({
  visible,
  pendingCount,
  onClose,
}: {
  visible: boolean;
  pendingCount: number;
  onClose: () => void;
}) {
  const { t } = useTranslation(['kiosk', 'app', 'common', 'errors']);
  const { leave, markRevoked } = useKioskMode();
  const [clockCode, setClockCode] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const close = (): void => {
    setClockCode('');
    setPin('');
    setError(null);
    onClose();
  };

  const submit = async (): Promise<void> => {
    if (busy) return;
    if (pendingCount > 0) {
      setError(t('app:kiosk.exit.pending', { count: pendingCount }));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await kioskApi.call(endpoints.kiosk.unpair, {
        body: { clockCode: Number(clockCode), pin },
      });
      await leave();
    } catch (caught) {
      setPin('');
      if (isDeviceRevoked(caught)) {
        await markRevoked();
        return;
      }
      setError(
        caught instanceof ApiError && caught.code === 'FORBIDDEN'
          ? t('kiosk:exit.denied')
          : kioskErrorMessage(t, caught),
      );
      setBusy(false);
    }
  };

  return (
    <Sheet visible={visible} title={t('kiosk:exit.title')} onClose={close} testID="kiosk-exit">
      <Text style={text.body}>{t('kiosk:exit.prompt')}</Text>
      <TextField
        label={t('kiosk:keypad.clockCode')}
        value={clockCode}
        onChangeText={(value) => {
          setClockCode(value.replace(/\D/g, ''));
        }}
        keyboardType="number-pad"
        maxLength={CLOCK_CODE_MAX_DIGITS}
        autoComplete="off"
        testID="kiosk-exit-code"
      />
      <TextField
        label={t('kiosk:keypad.pin')}
        value={pin}
        onChangeText={(value) => {
          setPin(value.replace(/\D/g, ''));
        }}
        keyboardType="number-pad"
        secureTextEntry
        maxLength={PIN_DIGITS}
        // Neither a password manager nor the keyboard history may keep a manager's PIN.
        autoComplete="off"
        textContentType="none"
        autoCorrect={false}
        testID="kiosk-exit-pin"
      />
      <ErrorText message={error} testID="kiosk-exit-error" />
      <Button
        label={t('app:kiosk.exit.submit')}
        loading={busy}
        disabled={clockCode.length < 3 || pin.length !== PIN_DIGITS}
        onPress={() => void submit()}
        testID="kiosk-exit-submit"
      />
      <Button label={t('app:kiosk.exit.cancel')} variant="link" onPress={close} />
    </Sheet>
  );
}
