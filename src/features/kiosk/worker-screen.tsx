import { localDateTime, type TimeEventType } from '@kvnann/gastroflow-domain';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/button';
import { space, text } from '@/theme';
import { allowedActions, type KioskFlowState } from './kiosk-flow';

interface WorkerScreenProps {
  flow: Extract<KioskFlowState, { step: 'worker' | 'worker-offline' | 'confirmed' }>;
  timeZone: string;
  onAct: (type: TimeEventType) => void;
  onCancel: () => void;
}

const timeOf = (iso: string, timeZone: string): string =>
  localDateTime(new Date(iso), timeZone).time;

/** The worker's state with only the actions that make sense, or the confirmation after one. */
export function WorkerScreen({ flow, timeZone, onAct, onCancel }: WorkerScreenProps) {
  const { t } = useTranslation(['kiosk', 'timeTracking', 'common']);

  if (flow.step === 'confirmed') {
    return (
      <View style={styles.page} accessibilityLiveRegion="polite">
        <Text style={styles.big} testID="kiosk-confirmation">
          {t(`kiosk:confirmation.${flow.type}`, {
            name: flow.firstName,
            time: timeOf(flow.occurredAt, timeZone),
          })}
        </Text>
      </View>
    );
  }

  const online = flow.step === 'worker';
  const firstName = online ? flow.worker.firstName : flow.firstName;
  const state = online ? flow.worker.state : flow.cachedState;
  const since = online ? flow.worker.since : null;
  const shifts = online
    ? flow.worker.todayShifts.map((s) => `${s.startTime}–${s.endTime}`).join(', ')
    : null;

  return (
    <View style={styles.page}>
      <Text style={text.title} accessibilityRole="header" testID="kiosk-greeting">
        {t('kiosk:greeting', { name: firstName })}
      </Text>
      <Text style={styles.state} testID="kiosk-state">
        {t(`timeTracking:state.${state}`)}
        {since === null ? '' : ` · ${t('kiosk:status', { time: timeOf(since, timeZone) })}`}
      </Text>
      {shifts === null ? null : (
        <Text style={text.body}>
          {shifts === '' ? t('kiosk:noShiftsToday') : t('kiosk:todayShifts', { shifts })}
        </Text>
      )}
      <View style={styles.actions}>
        {allowedActions(flow).map((type) => (
          <Button
            key={type}
            label={t(`kiosk:actions.${type}`)}
            onPress={() => {
              onAct(type);
            }}
            testID={`kiosk-action-${type}`}
          />
        ))}
        <Button
          label={t('kiosk:keypad.back')}
          variant="link"
          onPress={onCancel}
          testID="kiosk-cancel"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, justifyContent: 'center', gap: space[4], padding: space[5] },
  big: { ...text.title, fontSize: 32, textAlign: 'center' },
  state: { ...text.body, fontSize: 20 },
  actions: { gap: space[3], marginTop: space[3] },
});
