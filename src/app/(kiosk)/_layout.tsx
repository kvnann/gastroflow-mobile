import { Stack } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import { useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { UNPAIR_LONG_PRESS_MS } from '@/features/kiosk/kiosk-constants';
import { useKioskMode } from '@/features/kiosk/kiosk-mode';
import { UnpairPrompt } from '@/features/kiosk/unpair-prompt';
import { colors, space, text } from '@/theme';

/** Full-screen shell of the tablet: awake, no way back, store name as the hidden way out. */
export default function KioskLayout() {
  const { state } = useKioskMode();
  const [exitOpen, setExitOpen] = useState(false);
  useKeepAwake();

  useEffect(() => {
    // The kiosk has nothing behind it; a worker must not back out of it.
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => {
      subscription.remove();
    };
  }, []);

  if (state.status === 'loading' || state.status === 'worker') return null;
  return (
    <SafeAreaView style={styles.page} edges={['top', 'bottom', 'left', 'right']}>
      <Pressable
        accessibilityRole="header"
        delayLongPress={UNPAIR_LONG_PRESS_MS}
        onLongPress={() => {
          if (state.status === 'kiosk') setExitOpen(true);
        }}
        style={styles.header}
        testID="kiosk-store"
      >
        <Text style={text.title}>{state.device.storeName}</Text>
      </Pressable>
      <View style={styles.body}>
        <Stack screenOptions={{ headerShown: false, animation: 'none', gestureEnabled: false }}>
          <Stack.Protected guard={state.status === 'kiosk'}>
            <Stack.Screen name="index" />
          </Stack.Protected>
          <Stack.Protected guard={state.status === 'revoked'}>
            <Stack.Screen name="revoked" />
          </Stack.Protected>
        </Stack>
      </View>
      <UnpairPrompt
        visible={exitOpen}
        pendingCount={0}
        onClose={() => {
          setExitOpen(false);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  header: { alignItems: 'center', padding: space[4] },
  body: { flex: 1 },
});
