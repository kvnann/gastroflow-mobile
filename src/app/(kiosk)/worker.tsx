import { StyleSheet, View } from 'react-native';
import { useKioskMode } from '@/features/kiosk/kiosk-mode';
import { useKioskSession } from '@/features/kiosk/kiosk-session';
import { WorkerScreen } from '@/features/kiosk/worker-screen';

/** State and actions of the worker who just entered a valid code and PIN, or the confirmation. */
export default function WorkerRoute() {
  const { state } = useKioskMode();
  const { flow, act, cancel, touch } = useKioskSession();
  if (state.status !== 'kiosk') return null;
  if (flow.step !== 'worker' && flow.step !== 'worker-offline' && flow.step !== 'confirmed') {
    return null;
  }
  return (
    <View style={styles.fill} onTouchStart={touch}>
      <WorkerScreen
        flow={flow}
        timeZone={state.device.timezone}
        onAct={(type) => void act(type)}
        onCancel={cancel}
      />
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
