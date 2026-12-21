import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Keypad } from '@/features/kiosk/keypad';
import {
  initialKioskFlow,
  type KeypadState,
  type KioskFlowState,
} from '@/features/kiosk/kiosk-flow';
import { useKioskSession } from '@/features/kiosk/kiosk-session';

/** The locked keypad; also the place where a failed entry says why. */
export default function KeypadScreen() {
  const { t } = useTranslation(['kiosk', 'app', 'errors']);
  const { flow, digit, deleteDigit, next, back, touch } = useKioskSession();

  let notice: string | null = null;
  if (flow.step === 'locked') notice = t('kiosk:locked', { minutes: flow.minutes });
  else if (flow.step === 'error') notice = noticeOf(flow, t);

  const pad: KeypadState | Extract<KioskFlowState, { step: 'verifying' }> | null =
    flow.step === 'keypad' || flow.step === 'verifying'
      ? flow
      : flow.step === 'locked' || flow.step === 'error'
        ? initialKioskFlow
        : null;
  if (pad === null) return null;
  return (
    <View style={styles.fill} onTouchStart={touch}>
      <Keypad
        flow={pad}
        notice={notice}
        onDigit={digit}
        onDelete={deleteDigit}
        onNext={next}
        onBack={back}
      />
    </View>
  );
}

function noticeOf(
  flow: Extract<KioskFlowState, { step: 'error' }>,
  t: ReturnType<typeof useTranslation>['t'],
): string {
  switch (flow.reason) {
    case 'credentials':
      return t('kiosk:unknownCode');
    case 'not-member':
      return t('errors:KIOSK_NOT_STORE_MEMBER');
    case 'unknown-code':
      return t('app:kiosk.unknownClockCode');
    case 'ticket-expired':
      return t('app:kiosk.ticketExpired');
    case 'not-saved':
      return t('app:kiosk.notSaved');
    case 'failed':
      return t(`errors:${flow.code ?? 'INTERNAL'}`);
  }
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
