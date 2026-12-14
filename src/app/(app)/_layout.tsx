import { Redirect, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { NotificationBell } from '@/features/notifications/notification-bell';
import { useSession } from '@/features/session/use-session';
import { colors } from '@/theme';

export default function AppLayout() {
  const { state } = useSession();
  const { t } = useTranslation(['common', 'account', 'shifts', 'app', 'notifications']);
  if (state.status === 'anonymous') return <Redirect href="/login" />;
  if (state.status === 'offline') return <Redirect href="/offline" />;
  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.primary,
        headerStyle: { backgroundColor: colors.bg },
        headerTitleStyle: { color: colors.text },
        headerBackButtonDisplayMode: 'minimal',
      }}
    >
      <Stack.Screen
        name="index"
        options={{ title: t('common:appName'), headerRight: () => <NotificationBell /> }}
      />
      <Stack.Screen name="notifications" options={{ title: t('notifications:inbox.title') }} />
      <Stack.Screen name="my-shifts" options={{ title: t('shifts:myShifts.title') }} />
      <Stack.Screen name="plan" options={{ title: t('app:shifts.plan') }} />
      <Stack.Screen name="open-shifts" options={{ title: t('shifts:openShifts.title') }} />
      <Stack.Screen name="claims" options={{ title: t('shifts:claims.title') }} />
      <Stack.Screen name="shift/[shiftId]" options={{ title: t('shifts:title') }} />
      <Stack.Screen name="profile" options={{ title: t('account:profile.title') }} />
      <Stack.Screen name="set-pin" options={{ title: t('account:pin.title') }} />
      <Stack.Screen name="settings" options={{ title: t('account:title') }} />
    </Stack>
  );
}
