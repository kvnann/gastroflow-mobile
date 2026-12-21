import { addDays, monthOf } from '@kvnann/gastroflow-domain';
import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { useIsFocused, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAnimatedReaction } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { Button } from '@/components/button';
import { TAB_BAR_CLEARANCE } from '@/components/floating-tab-bar';
import { ScrollGradient } from '@/components/scroll-gradient';
import { TopBlur } from '@/components/top-blur';
import { useAccess } from '@/features/access/use-access';
import { claimsQuery, openShiftRange, openShiftsQuery } from '@/features/claims/use-claims';
import { useAppContext } from '@/features/context/context-provider';
import { hasOnlyArchivedStores } from '@/features/context/resolve-context';
import { StoreDropdown } from '@/features/context/store-dropdown';
import { VacationHubCard } from '@/features/absences/vacation-hub-card';
import { AvailabilityHubCard } from '@/features/availability/availability-hub-card';
import { NotificationBell } from '@/features/notifications/notification-bell';
import { PushPromptCard } from '@/features/push/push-prompt-card';
import { MyHoursHubCard } from '@/features/time-tracking/my-hours-hub-card';
import { myShiftsQuery } from '@/features/shifts/shift-queries';
import { OwnShiftList } from '@/features/shifts/own-shift-list';
import { useStoreToday } from '@/features/shifts/use-store-today';
import { usePullToRefresh } from '@/lib/use-pull-to-refresh';
import { useUnderStatusBarScroll } from '@/lib/use-under-status-bar-scroll';
import { colors, font, page, radius, shadow, space, text } from '@/theme';

/** Own shifts listed on the hub before "See all" leads to the full list. */
const HOME_SHIFTS = 5;
/** The header glow fades out over this many points... */
const GLOW_FADE = 160;
/** ...and reaches this far below the header. */
const GLOW_TAIL = 48;

export default function HomeScreen() {
  const { t } = useTranslation(['home', 'nav', 'stores', 'common', 'account', 'app', 'shifts']);
  const router = useRouter();
  const { status, memberships, membership, storeId, retry } = useAppContext();
  const { businessId, today } = useStoreToday();
  const nextShifts = useQuery({
    ...myShiftsQuery(
      businessId ?? '',
      today === undefined ? { from: '', to: '' } : { from: today, to: addDays(today, 13) },
    ),
    enabled: businessId !== null && today !== undefined,
  });
  const access = useAccess();
  const canApprove = access.can('shifts', 'edit');
  const openShifts = useQuery({
    ...openShiftsQuery(businessId ?? '', storeId ?? '', openShiftRange(today ?? '1970-01-01')),
    enabled: businessId !== null && storeId !== null && today !== undefined,
  });
  const pendingClaims = useQuery({
    ...claimsQuery(businessId ?? '', storeId ?? '', 'pending'),
    enabled: businessId !== null && storeId !== null && canApprove,
  });
  const multiStore = (membership?.stores.filter((s) => s.status === 'active').length ?? 0) > 1;
  const archivedOnly = hasOnlyArchivedStores(memberships);
  const { top } = useSafeAreaInsets();
  const refresh = usePullToRefresh(top, page.onGlow);
  const { scrollRef, scrollY, contentTop, layoutTop, scrollProps } = useUnderStatusBarScroll();
  const [glowEnd, setGlowEnd] = useState(0);
  const focused = useIsFocused();
  // Light status bar text while the navy header is behind it, dark once the page has scrolled past.
  const [onNavy, setOnNavy] = useState(true);
  useAnimatedReaction(
    () => glowEnd === 0 || top + scrollY.value < glowEnd - GLOW_FADE / 2,
    (navy, previous) => {
      if (navy !== previous) scheduleOnRN(setOnNavy, navy);
    },
  );

  return (
    <View style={styles.page}>
      {focused ? <StatusBar style={onNavy ? 'light' : 'dark'} /> : null}
      <LinearGradient
        pointerEvents="none"
        colors={[page.gradientTop, page.base]}
        locations={[0, 0.45]}
        style={StyleSheet.absoluteFill}
      />
      <ScrollGradient scrollY={scrollY} height={glowEnd} fade={GLOW_FADE} />
      <ScrollView
        ref={scrollRef}
        {...scrollProps}
        {...refresh}
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={[styles.content, { paddingTop: contentTop + space[3] }]}
      >
        <View
          style={styles.hero}
          onLayout={(event) => {
            const { y, height } = event.nativeEvent.layout;
            setGlowEnd(Math.round(layoutTop + y + height + GLOW_TAIL));
          }}
        >
          <View style={styles.top}>
            <StoreDropdown tone="light" style={styles.store} testID="home-context" />
            <NotificationBell color={page.onGlow} />
          </View>
          {status === 'ready' && membership ? (
            <Text style={styles.heading} accessibilityRole="header">
              {t('app:home.nextShifts')}
            </Text>
          ) : null}
        </View>
        {status === 'ready' && membership && nextShifts.isError ? (
          <View style={styles.panel} testID="home-next-shifts-error">
            <Text style={text.body}>{t('app:shifts.loadError')}</Text>
            <Button
              label={t('common:retry')}
              variant="secondary"
              onPress={() => void nextShifts.refetch()}
              testID="home-next-shifts-retry"
            />
          </View>
        ) : null}
        {status === 'ready' && membership && today !== undefined && nextShifts.isSuccess ? (
          nextShifts.data.length === 0 ? (
            <View style={styles.panel} testID="home-next-shifts">
              <Text style={text.body} testID="home-empty">
                {t('shifts:myShifts.empty')}
              </Text>
            </View>
          ) : (
            <View testID="home-next-shifts">
              <OwnShiftList
                shifts={nextShifts.data}
                today={today}
                businessId={businessId ?? ''}
                showStore={multiStore}
                limit={HOME_SHIFTS}
                onSeeAll={() => {
                  router.push('/my-shifts');
                }}
                testID="home-shifts"
              />
            </View>
          )
        ) : null}
        <PushPromptCard />
        {status === 'ready' && membership && businessId !== null ? (
          <>
            <AvailabilityHubCard businessId={businessId} />
            {today !== undefined ? (
              <>
                <VacationHubCard businessId={businessId} year={Number(today.slice(0, 4))} />
                <MyHoursHubCard businessId={businessId} month={monthOf(today)} />
              </>
            ) : null}
          </>
        ) : null}
        {status === 'ready' && membership ? (
          <>
            <Button
              label={t('app:home.openShifts', { count: openShifts.data?.items.length ?? 0 })}
              variant="secondary"
              onPress={() => {
                router.push('/open-shifts');
              }}
              testID="home-open-shifts"
            />
            {canApprove ? (
              <Button
                label={t('app:home.claims', { count: pendingClaims.data?.length ?? 0 })}
                variant="secondary"
                onPress={() => {
                  router.push('/claims');
                }}
                testID="home-claims"
              />
            ) : null}
          </>
        ) : null}
        {status === 'ready' && !membership && !archivedOnly ? (
          <View style={styles.panel} testID="home-no-business">
            <Text style={text.label} accessibilityRole="header">
              {t('home:noBusiness.title')}
            </Text>
            <Text style={text.body}>{t('home:noBusiness.description')}</Text>
          </View>
        ) : null}
        {status === 'ready' && !membership && archivedOnly ? (
          <View style={styles.panel} testID="home-archived-only">
            <Text style={text.label} accessibilityRole="header">
              {t('app:home.archivedOnly.title')}
            </Text>
            <Text style={text.body}>{t('app:home.archivedOnly.description')}</Text>
          </View>
        ) : null}
        {status === 'error' ? (
          <View style={styles.panel} testID="home-memberships-error">
            <Text style={text.body}>{t('common:offline.description')}</Text>
            <Button label={t('common:retry')} variant="secondary" onPress={retry} />
          </View>
        ) : null}
      </ScrollView>
      <TopBlur scrollY={scrollY} glow={{ height: glowEnd, fade: GLOW_FADE }} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: page.base },
  content: {
    gap: space[4],
    paddingHorizontal: space[5],
    paddingBottom: TAB_BAR_CLEARANCE,
  },
  hero: { gap: space[3] },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[3],
  },
  store: { flexShrink: 1 },
  heading: { color: page.onGlow, fontSize: font.size.md, fontWeight: '600' },
  // Everything below the navy header sits on white cards, so it reads on any part of the fade.
  panel: {
    gap: space[2],
    padding: space[4],
    borderRadius: radius.card,
    backgroundColor: colors.bg,
    boxShadow: shadow.md,
  },
});
