import { Stack, useRouter } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { UNPAIR_LONG_PRESS_MS } from '@/features/kiosk/kiosk-constants';
import { useKioskMode } from '@/features/kiosk/kiosk-mode';
import { KioskSessionProvider, useKioskSession } from '@/features/kiosk/kiosk-session';
import { OfflineBanner } from '@/features/kiosk/offline-banner';
import { UnpairPrompt } from '@/features/kiosk/unpair-prompt';
import { colors, space, text } from '@/theme';

/** Full-screen shell of the tablet: awake, no way back, store name as the hidden way out. */
function Frame({
  storeName,
  pendingCount,
  canExit,
  children,
}: {
  storeName: string;
  pendingCount: number;
  canExit: boolean;
  children: ReactNode;
}) {
  const [exitOpen, setExitOpen] = useState(false);
  return (
    <SafeAreaView style={styles.page} edges={['top', 'bottom', 'left', 'right']}>
      <Pressable
        accessibilityRole="header"
        delayLongPress={UNPAIR_LONG_PRESS_MS}
        onLongPress={() => {
          if (canExit) setExitOpen(true);
        }}
        style={styles.header}
        testID="kiosk-store"
      >
        <Text style={text.title}>{storeName}</Text>
      </Pressable>
      {children}
      <UnpairPrompt
        visible={exitOpen}
        pendingCount={pendingCount}
        onClose={() => {
          setExitOpen(false);
        }}
      />
    </SafeAreaView>
  );
}

/** The worker route follows the flow: it shows while someone is at the state screen. */
function KioskStack() {
  const router = useRouter();
  const { flow } = useKioskSession();
  const atWorker =
    flow.step === 'worker' || flow.step === 'worker-offline' || flow.step === 'confirmed';
  const shown = useRef(false);
  useEffect(() => {
    // The first screen is the index route already; only a change of the flow navigates.
    if (shown.current === atWorker) return;
    shown.current = atWorker;
    router.replace(atWorker ? '/worker' : '/');
  }, [atWorker, router]);
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'none', gestureEnabled: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="worker" />
    </Stack>
  );
}

function ActiveKiosk({ storeName }: { storeName: string }) {
  const { sync } = useKioskSession();
  return (
    <Frame storeName={storeName} pendingCount={sync.pendingCount} canExit>
      <OfflineBanner />
      <View style={styles.body}>
        <KioskStack />
      </View>
    </Frame>
  );
}

export default function KioskLayout() {
  const { state } = useKioskMode();
  useKeepAwake();

  useEffect(() => {
    // The kiosk has nothing behind it; a worker must not back out of it.
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => {
      subscription.remove();
    };
  }, []);

  if (state.status === 'kiosk') {
    return (
      <KioskSessionProvider>
        <ActiveKiosk storeName={state.device.storeName} />
      </KioskSessionProvider>
    );
  }
  if (state.status === 'revoked') {
    return (
      <Frame storeName={state.device.storeName} pendingCount={0} canExit={false}>
        <View style={styles.body}>
          <Stack screenOptions={{ headerShown: false, animation: 'none', gestureEnabled: false }}>
            <Stack.Screen name="revoked" />
          </Stack>
        </View>
      </Frame>
    );
  }
  return null;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  header: { alignItems: 'center', padding: space[4] },
  body: { flex: 1 },
});
