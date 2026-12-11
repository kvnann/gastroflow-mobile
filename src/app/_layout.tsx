import { QueryClientProvider } from '@tanstack/react-query';
import { getLocales } from 'expo-localization';
import { Slot } from 'expo-router';
import { SessionProvider } from '@/features/session/session-provider';
import { initI18n, initialLocale } from '@/lib/i18n';
import { queryClient } from '@/lib/query-client';

void initI18n(initialLocale(getLocales()));

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <Slot />
      </SessionProvider>
    </QueryClientProvider>
  );
}
