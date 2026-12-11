import { QueryClientProvider } from '@tanstack/react-query';
import { Slot } from 'expo-router';
import { SessionProvider } from '@/features/session/session-provider';
import { queryClient } from '@/lib/query-client';

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <Slot />
      </SessionProvider>
    </QueryClientProvider>
  );
}
