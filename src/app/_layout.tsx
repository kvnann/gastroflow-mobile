import { QueryClientProvider } from '@tanstack/react-query';
import { getLocales } from 'expo-localization';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, type ReactNode } from 'react';
import { AppContextProvider } from '@/features/context/context-provider';
import { KioskModeProvider, useKioskMode } from '@/features/kiosk/kiosk-mode';
import { PushProvider } from '@/features/push/push-provider';
import { SessionProvider } from '@/features/session/session-provider';
import { initI18n, initialLocale } from '@/lib/i18n';
import { queryClient } from '@/lib/query-client';

void initI18n(initialLocale(getLocales()));

/**
 * One navigator for both modes. Routes of the other mode are protected, so a deep link cannot
 * open a worker screen on a tablet (which has no session providers) or a kiosk screen on a phone.
 * Pairing is open on phones and on a revoked tablet, never on a working one.
 */
function RootStack({ kiosk, canPair }: { kiosk: boolean; canPair: boolean }) {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={kiosk}>
        <Stack.Screen name="(kiosk)" />
      </Stack.Protected>
      <Stack.Protected guard={!kiosk}>
        <Stack.Screen name="(app)" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="invite" />
        <Stack.Screen name="offline" />
      </Stack.Protected>
      <Stack.Protected guard={canPair}>
        <Stack.Screen name="kiosk-pair" />
      </Stack.Protected>
    </Stack>
  );
}

/** A tablet runs without worker session, store context and push: only the kiosk stack. */
function KioskShell({ children }: { children: ReactNode }) {
  useEffect(() => {
    // The session provider normally hides the splash; the tablet never mounts it.
    SplashScreen.hide();
  }, []);
  return children;
}

function ModeGate() {
  const { state } = useKioskMode();
  if (state.status === 'loading') return null;
  if (state.status !== 'worker') {
    return (
      <KioskShell>
        <StatusBar style="dark" />
        <RootStack kiosk canPair={state.status === 'revoked'} />
      </KioskShell>
    );
  }
  return (
    <SessionProvider>
      <AppContextProvider>
        <PushProvider>
          <StatusBar style="dark" />
          <RootStack kiosk={false} canPair />
        </PushProvider>
      </AppContextProvider>
    </SessionProvider>
  );
}

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <KioskModeProvider>
        <ModeGate />
      </KioskModeProvider>
    </QueryClientProvider>
  );
}
