import { Redirect, Stack, useGlobalSearchParams, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useSession } from '@/features/session/use-session';
import { parseAppLink } from '@/features/links/app-link';
import { pendingLink } from '@/lib/pending-link';
import { colors, radius } from '@/theme';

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
  const { t } = useTranslation([
    'common',
    'account',
    'shifts',
    'app',
    'notifications',
    'availability',
    'absences',
    'timeTracking',
  ]);
  if (state.status === 'anonymous') return <SignedOutRedirect />;
  if (state.status === 'offline') return <Redirect href="/offline" />;
  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.primary,
        headerStyle: { backgroundColor: colors.bg },
        headerTitleStyle: { color: colors.text },
        headerBackButtonDisplayMode: 'minimal',
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false, title: t('common:appName') }} />
      <Stack.Screen name="notifications" options={{ title: t('notifications:inbox.title') }} />
      <Stack.Screen name="my-shifts" options={{ title: t('shifts:myShifts.title') }} />
      <Stack.Screen name="open-shifts" options={{ title: t('shifts:openShifts.title') }} />
      <Stack.Screen name="claims" options={{ title: t('shifts:claims.title') }} />
      <Stack.Screen name="availability/index" options={{ title: t('availability:title') }} />
      <Stack.Screen
        name="availability/[requestId]"
        options={{ title: t('availability:form.title') }}
      />
      <Stack.Screen name="vacation" options={{ title: t('absences:balance.title') }} />
      <Stack.Screen name="my-hours" options={{ title: t('timeTracking:myHours.title') }} />
      <Stack.Screen
        name="shift/[shiftId]"
        // A native sheet over the current screen: the iOS page sheet, Android's bottom sheet.
        options={{
          title: t('shifts:title'),
          presentation: 'formSheet',
          headerShown: false,
          sheetAllowedDetents: [0.65, 1],
          sheetGrabberVisible: true,
          sheetCornerRadius: radius.card,
          contentStyle: { backgroundColor: colors.bg },
        }}
      />
      <Stack.Screen name="set-pin" options={{ title: t('account:pin.title') }} />
      <Stack.Screen
        name="notification-settings"
        options={{ title: t('notifications:preferences.title') }}
      />
    </Stack>
  );
}
