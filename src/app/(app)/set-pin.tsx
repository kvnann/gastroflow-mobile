import { endpoints } from '@kvnann/gastroflow-contracts';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';
import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { PinPad } from '@/components/pin-pad';
import { Screen } from '@/components/screen';
import { useAnnounce } from '@/components/use-announce';
import { errorCode } from '@/features/auth/auth-errors';
import { useAppContext } from '@/features/context/context-provider';
import { membershipsQuery } from '@/features/context/use-memberships';
import {
  initialPinFlow,
  PIN_LENGTH,
  pinFlowReducer,
  type PinFlowEvent,
  type PinFlowState,
} from '@/features/pin/pin-flow';
import { api } from '@/lib/api';
import { text } from '@/theme';

export default function SetPinScreen() {
  const { t } = useTranslation(['account', 'errors', 'app', 'common', 'home']);
  const router = useRouter();
  const queryClient = useQueryClient();
  const { membership, status } = useAppContext();
  const businessId = membership?.business.id ?? null;
  const [flow, setFlow] = useState<PinFlowState>(initialPinFlow);
  // Taps can arrive faster than a render; the ref keeps the reducer input current.
  const flowRef = useRef(flow);

  const send = (event: PinFlowEvent): void => {
    const previous = flowRef.current;
    const next = pinFlowReducer(previous, event);
    if (next === previous) return;
    flowRef.current = next;
    setFlow(next);
    if (next.step === 'submitting' && businessId !== null) void submit(next.pin, businessId);
  };

  const submit = async (pin: string, id: string): Promise<void> => {
    try {
      await api.call(endpoints.me.setPin, { params: { businessId: id }, body: { pin } });
      send({ type: 'saved' });
      void queryClient.invalidateQueries({ queryKey: membershipsQuery.queryKey });
    } catch (caught) {
      send({ type: 'failed', reason: errorCode(caught) });
    }
  };

  const entering = flow.step === 'enter' || flow.step === 'confirm';
  const prompt = flow.step === 'confirm' ? t('account:pin.confirm') : t('account:pin.enter');
  const notice =
    flow.step === 'enter' && flow.reason === 'TOO_SIMPLE'
      ? t('errors:PIN_TOO_SIMPLE')
      : flow.step === 'enter' && flow.reason === 'MISMATCH'
        ? t('account:pin.mismatch')
        : null;

  useAnnounce(flow.step === 'done' ? t('account:pin.saved') : entering ? prompt : null);

  if (status === 'ready' && membership === null) {
    return (
      <Screen edges={['bottom', 'left', 'right']}>
        <Text style={text.label} accessibilityRole="header">
          {t('home:noBusiness.title')}
        </Text>
        <Text style={text.body} testID="pin-no-business">
          {t('home:noBusiness.description')}
        </Text>
        <Button
          label={t('common:back')}
          variant="secondary"
          onPress={() => {
            router.back();
          }}
          testID="pin-no-business-back"
        />
      </Screen>
    );
  }

  return (
    <Screen edges={['bottom', 'left', 'right']}>
      {entering || flow.step === 'submitting' ? (
        <>
          <Text
            style={text.body}
            accessibilityRole="header"
            accessibilityLiveRegion="polite"
            testID="pin-prompt"
          >
            {prompt}
          </Text>
          <ErrorText message={notice} testID="pin-error" />
          <PinPad
            length={flow.step === 'submitting' ? PIN_LENGTH : entering ? flow.entry.length : 0}
            total={PIN_LENGTH}
            disabled={flow.step === 'submitting' || businessId === null}
            onDigit={(digit) => {
              send({ type: 'digit', digit });
            }}
            onDelete={() => {
              send({ type: 'delete' });
            }}
          />
        </>
      ) : null}
      {flow.step === 'done' ? (
        <>
          <Text
            style={text.body}
            accessibilityRole="header"
            accessibilityLiveRegion="polite"
            testID="pin-saved"
          >
            {t('account:pin.saved')}
          </Text>
          <Button
            label={t('app:pin.done')}
            onPress={() => {
              router.back();
            }}
            testID="pin-done"
          />
        </>
      ) : null}
      {flow.step === 'error' ? (
        <>
          <ErrorText message={t(`errors:${flow.reason}`)} testID="pin-error" />
          <Button
            label={t('common:retry')}
            onPress={() => {
              send({ type: 'retry' });
            }}
            testID="pin-retry"
          />
        </>
      ) : null}
    </Screen>
  );
}
