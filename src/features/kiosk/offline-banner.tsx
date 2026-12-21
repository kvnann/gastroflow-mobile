import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { withAlpha } from '@/lib/with-alpha';
import { colors, radius, space, text } from '@/theme';
import { showsClockWarning } from './clock-warning';
import { useKioskSession } from './kiosk-session';

/** Offline state with the number of clock events not yet sent, and the clock-drift warning. */
export function OfflineBanner() {
  const { t } = useTranslation(['kiosk', 'app']);
  const { sync } = useKioskSession();
  const offline = sync.offline || sync.pendingCount > 0;
  const drift = showsClockWarning(sync.clockOff);
  if (!offline && !drift) return null;
  return (
    <View style={styles.wrap} accessibilityLiveRegion="polite" testID="kiosk-banner">
      {offline ? (
        <Text style={text.label} testID="kiosk-offline">
          {t('kiosk:offline.banner', { count: sync.pendingCount })}
        </Text>
      ) : null}
      {drift ? (
        <Text style={text.label} testID="kiosk-clock-warning">
          {t('app:kiosk.clockOff', { minutes: sync.clockOff })}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: space[1],
    marginHorizontal: space[4],
    padding: space[3],
    borderRadius: radius.md,
    backgroundColor: withAlpha(colors.warning, 0.15),
  },
});
