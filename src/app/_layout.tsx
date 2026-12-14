import { QueryClientProvider } from '@tanstack/react-query';
import { getLocales } from 'expo-localization';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AppContextProvider } from '@/features/context/context-provider';
import { SessionProvider } from '@/features/session/session-provider';
import { initI18n, initialLocale } from '@/lib/i18n';
import { queryClient } from '@/lib/query-client';

void initI18n(initialLocale(getLocales()));

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <AppContextProvider>
          <StatusBar style="dark" />
          <Stack screenOptions={{ headerShown: false }} />
        </AppContextProvider>
      </SessionProvider>
    </QueryClientProvider>
  );
}
