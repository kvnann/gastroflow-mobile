import { Redirect, Stack, useGlobalSearchParams, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { NotificationBell } from '@/features/notifications/notification-bell';
import { useSession } from '@/features/session/use-session';
import { parseAppLink } from '@/features/links/app-link';
import { pendingLink } from '@/lib/pending-link';
import { colors } from '@/theme';

/** Sends a signed-out visitor to the login and remembers the screen they were opening. */
function SignedOutRedirect() {
  const pathname = usePathname();
  const params = useGlobalSearchParams();
  useEffect(() => {
    const query = new URLSearchParams(
      Object.entries(params).flatMap(([key, value]) =>
        typeof value === 'string' ? [[key, value]] : [],
      ),
    ).toString();
    const route = parseAppLink(query === '' ? pathname : `${pathname}?${query}`);
    if (route !== null) void pendingLink.save(route);
  }, [pathname, params]);
  return <Redirect href="/login" />;
}

export default function AppLayout() {
  const { state } = useSession();
  const { t } = useTranslation(['common', 'account', 'shifts', 'app', 'notifications']);
  if (state.status === 'anonymous') return <SignedOutRedirect />;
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
