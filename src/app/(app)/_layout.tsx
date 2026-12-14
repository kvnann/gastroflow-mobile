import { Redirect, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AppContextProvider } from '@/features/context/context-provider';
import { useSession } from '@/features/session/use-session';
import { colors } from '@/theme';

export default function AppLayout() {
  const { state } = useSession();
  const { t } = useTranslation(['common', 'account']);
  if (state.status === 'anonymous') return <Redirect href="/login" />;
  if (state.status === 'offline') return <Redirect href="/offline" />;
  return (
    <AppContextProvider>
      <Stack
        screenOptions={{
          headerTintColor: colors.primary,
          headerStyle: { backgroundColor: colors.bg },
          headerTitleStyle: { color: colors.text },
          headerBackButtonDisplayMode: 'minimal',
        }}
      >
        <Stack.Screen name="index" options={{ title: t('common:appName') }} />
        <Stack.Screen name="profile" options={{ title: t('account:profile.title') }} />
        <Stack.Screen name="set-pin" options={{ title: t('account:pin.title') }} />
        <Stack.Screen name="settings" options={{ title: t('account:title') }} />
      </Stack>
    </AppContextProvider>
  );
}
