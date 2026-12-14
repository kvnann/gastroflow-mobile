import { addDays } from '@kvnann/gastroflow-domain';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { useAccess } from '@/features/access/use-access';
import { claimsQuery, openShiftRange, openShiftsQuery } from '@/features/claims/use-claims';
import { useAppContext } from '@/features/context/context-provider';
import { hasOnlyArchivedStores } from '@/features/context/resolve-context';
import { ContextSheet } from '@/features/context/context-sheet';
import { formatDayHeading } from '@/features/shifts/format';
import { myShiftsQuery } from '@/features/shifts/shift-queries';
import { ShiftRow } from '@/features/shifts/shift-row';
import { useStoreToday } from '@/features/shifts/use-store-today';
import { PushPromptCard } from '@/features/push/push-prompt-card';
import { useSession } from '@/features/session/use-session';
import { useLocale } from '@/lib/use-locale';
import { colors, minTouchSize, radius, space, text } from '@/theme';

/** Own shifts shown on the hub. */
const NEXT_SHIFTS = 3;

export default function HomeScreen() {
  const { t } = useTranslation(['home', 'nav', 'stores', 'common', 'account', 'app', 'shifts']);
  const { state } = useSession();
  const router = useRouter();
  const { status, memberships, membership, storeId, select, retry } = useAppContext();
  const [sheetOpen, setSheetOpen] = useState(false);
  const firstName = state.status === 'authenticated' ? state.me.firstName : '';
  const locale = useLocale();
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
  const upcoming = useMemo(() => (nextShifts.data ?? []).slice(0, NEXT_SHIFTS), [nextShifts.data]);
  const archivedOnly = hasOnlyArchivedStores(memberships);
  const store = membership?.stores.find((candidate) => candidate.id === storeId);

  return (
    <Screen edges={['bottom', 'left', 'right']}>
      {membership && store ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${membership.business.displayName}, ${store.name}. ${t('stores:switcher.label')}`}
          onPress={() => {
            setSheetOpen(true);
          }}
          style={styles.context}
          testID="home-context"
        >
          <Text style={text.muted} testID="home-business">
            {membership.business.displayName}
          </Text>
          <Text style={text.label} testID="home-store">
            {store.name}
          </Text>
        </Pressable>
      ) : null}
      <Text style={text.title} accessibilityRole="header" testID="home-greeting">
        {t('home:greeting', { firstName })}
      </Text>
      <PushPromptCard />
      {status === 'ready' && membership && today !== undefined && nextShifts.isSuccess ? (
        <View style={styles.notice} testID="home-next-shifts">
          <Text style={text.label} accessibilityRole="header">
            {t('app:home.nextShifts')}
          </Text>
          {upcoming.length === 0 ? (
            <Text style={text.body} testID="home-empty">
              {t('shifts:myShifts.empty')}
            </Text>
          ) : (
            upcoming.map((shift) => (
              <View key={shift.id} style={styles.notice}>
                <Text style={text.muted}>{formatDayHeading(shift.date, locale, today)}</Text>
                <ShiftRow
                  shift={shift}
                  title={shift.storeName}
                  tone="own"
                  testID={`home-shift-${shift.id}`}
                  onPress={() => {
                    router.push({
                      pathname: '/shift/[shiftId]',
                      params: {
                        shiftId: shift.id,
                        businessId: businessId ?? '',
                        storeId: shift.storeId,
                      },
                    });
                  }}
                />
              </View>
            ))
          )}
        </View>
      ) : null}
      {status === 'ready' && membership ? (
        <>
          <Button
            label={t('shifts:myShifts.title')}
            onPress={() => {
              router.push('/my-shifts');
            }}
            testID="home-my-shifts"
          />
          <Button
            label={t('app:shifts.plan')}
            variant="secondary"
            onPress={() => {
              router.push('/plan');
            }}
            testID="home-plan"
          />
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
        <View style={styles.notice} testID="home-no-business">
          <Text style={text.label} accessibilityRole="header">
            {t('home:noBusiness.title')}
          </Text>
          <Text style={text.body}>{t('home:noBusiness.description')}</Text>
        </View>
      ) : null}
      {status === 'ready' && !membership && archivedOnly ? (
        <View style={styles.notice} testID="home-archived-only">
          <Text style={text.label} accessibilityRole="header">
            {t('app:home.archivedOnly.title')}
          </Text>
          <Text style={text.body}>{t('app:home.archivedOnly.description')}</Text>
        </View>
      ) : null}
      {status === 'error' ? (
        <View style={styles.notice} testID="home-memberships-error">
          <Text style={text.body}>{t('common:offline.description')}</Text>
          <Button label={t('common:retry')} variant="secondary" onPress={retry} />
        </View>
      ) : null}
      <Button
        label={t('account:profile.title')}
        variant="secondary"
        onPress={() => {
          router.push('/profile');
        }}
        testID="home-profile"
      />
      <Button
        label={t('nav:account')}
        variant="secondary"
        onPress={() => {
          router.push('/settings');
        }}
        testID="home-settings"
      />
      <ContextSheet
        visible={sheetOpen}
        memberships={memberships}
        businessId={membership?.business.id ?? null}
        storeId={storeId}
        onSelect={(nextBusinessId, nextStoreId) => {
          setSheetOpen(false);
          void select(nextBusinessId, nextStoreId);
        }}
        onClose={() => {
          setSheetOpen(false);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  context: {
    minHeight: minTouchSize,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    paddingHorizontal: space[3],
  },
  notice: { gap: space[2] },
});
