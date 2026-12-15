import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { endpoints, type Locale } from '@kvnann/gastroflow-contracts';
import { addDays } from '@kvnann/gastroflow-domain';
import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DropdownMenu, useMenuAnchor } from '@/components/dropdown-menu';
import { ErrorText } from '@/components/error-text';
import { TAB_BAR_CLEARANCE } from '@/components/floating-tab-bar';
import { getConfig } from '@/config';
import { errorMessage } from '@/features/auth/auth-errors';
import { useAppContext } from '@/features/context/context-provider';
import { unreadCountQuery } from '@/features/notifications/use-notifications';
import { useSession } from '@/features/session/use-session';
import { myShiftsQuery } from '@/features/shifts/shift-queries';
import { useStoreToday } from '@/features/shifts/use-store-today';
import { api } from '@/lib/api';
import { setLocale } from '@/lib/i18n';
import { usePullToRefresh } from '@/lib/use-pull-to-refresh';
import { colors, font, minTouchSize, page, radius, shadow, space, text } from '@/theme';

const locales: readonly Locale[] = ['de', 'en'];
type IconName = ComponentProps<typeof Ionicons>['name'];

export default function ProfileScreen() {
  const { t, i18n } = useTranslation(['common', 'account', 'nav', 'home', 'app', 'shifts']);
  const { t: tw } = useTranslation(['workers', 'notifications']);
  const insets = useSafeAreaInsets();
  const refresh = usePullToRefresh();
  const router = useRouter();
  const { state, signOut, applyMe } = useSession();
  const { membership, storeId } = useAppContext();
  const { businessId, today } = useStoreToday();
  const {
    ref: languageRef,
    anchor: languageAnchor,
    open: openLanguage,
    close: closeLanguage,
  } = useMenuAnchor();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const me = state.status === 'authenticated' ? state.me : null;
  const store = membership?.stores.find((candidate) => candidate.id === storeId);
  const { webUrl } = getConfig();
  const upcoming = useQuery({
    ...myShiftsQuery(
      businessId ?? '',
      today === undefined ? { from: '', to: '' } : { from: today, to: addDays(today, 13) },
    ),
    enabled: businessId !== null && today !== undefined,
  });
  const unread = useQuery({
    ...unreadCountQuery(businessId ?? ''),
    enabled: businessId !== null,
  });

  const changeLocale = async (locale: Locale): Promise<void> => {
    closeLanguage();
    if (locale === i18n.language) return;
    setError(null);
    setSaving(true);
    try {
      // Profile first: the language only changes in the UI once the server has stored it.
      const updated = applyMe(await api.call(endpoints.me.update, { body: { locale } }));
      if (updated) await setLocale(locale);
    } catch (caught) {
      setError(errorMessage(t, caught));
    } finally {
      setSaving(false);
    }
  };

  const logout = async (): Promise<void> => {
    setLeaving(true);
    try {
      await signOut();
    } finally {
      setLeaving(false);
    }
  };

  const count = upcoming.data?.length ?? 0;

  return (
    <View style={styles.page}>
      <LinearGradient
        pointerEvents="none"
        colors={[page.soft, page.base]}
        locations={[0, 0.5]}
        style={StyleSheet.absoluteFill}
      />
      <ScrollView
        {...refresh}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + space[6] }]}
      >
        {me ? (
          <View style={styles.hero}>
            <View style={styles.avatar} accessibilityElementsHidden>
              <Text style={styles.initials}>
                {`${me.firstName.slice(0, 1)}${me.lastName.slice(0, 1)}`.toUpperCase()}
              </Text>
            </View>
            <Text style={styles.name} accessibilityRole="header" testID="profile-name">
              {me.firstName} {me.lastName}
            </Text>
            <Text style={text.muted} testID="profile-email">
              {me.email}
            </Text>
            {membership ? (
              <View style={styles.pills}>
                <Pill
                  icon="id-card-outline"
                  label={`#${String(membership.clockCode)}`}
                  accessibilityLabel={t('account:clockCode', { code: membership.clockCode })}
                  testID="profile-clock-code"
                />
                {store ? (
                  <Pill
                    icon="storefront-outline"
                    label={`${tw(`workers:roles.${store.role}`)} · ${store.name}`}
                    testID="profile-role"
                  />
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}

        {membership ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              router.push('/my-shifts');
            }}
            style={({ pressed }) => [styles.card, styles.featured, pressed && styles.pressed]}
            testID="profile-my-shifts"
          >
            <View style={styles.flex}>
              <Text style={styles.featuredTitle}>{t('shifts:myShifts.title')}</Text>
              <Text style={text.muted}>
                {count === 0 ? t('app:account.noUpcoming') : t('app:account.upcoming', { count })}
              </Text>
            </View>
            <View style={styles.chevron}>
              <Ionicons name="chevron-forward" size={20} color={colors.text} />
            </View>
          </Pressable>
        ) : null}

        <View style={[styles.card, styles.menu]}>
          {membership ? (
            <>
              <Row
                icon="notifications"
                label={tw('notifications:inbox.title')}
                badge={unread.data?.count ?? 0}
                onPress={() => {
                  router.push('/notifications');
                }}
                testID="profile-notifications"
              />
              <Row
                icon="key"
                label={t('account:pin.title')}
                subtitle={
                  <Text style={styles.subtitle} testID="profile-pin-status">
                    {membership.hasPin ? t('account:pin.statusSet') : t('account:pin.statusNotSet')}
                  </Text>
                }
                onPress={() => {
                  router.push('/set-pin');
                }}
                testID="profile-set-pin"
              />
            </>
          ) : null}
          <Row
            icon="options"
            label={tw('notifications:preferences.title')}
            onPress={() => {
              router.push('/notification-settings');
            }}
            testID="profile-notification-settings"
          />
          <View ref={languageRef} collapsable={false}>
            <Row
              icon="language"
              label={t('common:language')}
              subtitle={
                <Text style={styles.subtitle}>
                  {t(`common:languages.${i18n.language === 'en' ? 'en' : 'de'}`)}
                </Text>
              }
              disabled={saving}
              onPress={openLanguage}
              testID="profile-language"
            />
          </View>
          <Row
            icon="log-out"
            label={t('nav:logout')}
            disabled={leaving}
            onPress={() => void logout()}
            testID="profile-logout"
          />
        </View>

        <ErrorText message={error} testID="profile-error" />
        {webUrl === undefined ? null : (
          <Text style={[text.muted, styles.center]} testID="profile-web-note">
            {t('home:manageOnWeb', { url: webUrl })}
          </Text>
        )}
        <Text style={[text.muted, styles.center]} testID="settings-version">
          {t('account:appVersion', { version: Constants.expoConfig?.version ?? '' })}
        </Text>
      </ScrollView>
      <DropdownMenu
        anchor={languageAnchor}
        sections={[
          {
            key: 'languages',
            items: locales.map((locale) => ({
              key: locale,
              label: t(`common:languages.${locale}`),
              selected: i18n.language === locale,
              onPress: () => void changeLocale(locale),
              testID: `profile-language-${locale}`,
            })),
          },
        ]}
        onClose={closeLanguage}
        testID="profile-language-menu"
      />
    </View>
  );
}

function Pill({
  icon,
  label,
  accessibilityLabel,
  testID,
}: {
  icon: IconName;
  label: string;
  accessibilityLabel?: string;
  testID: string;
}) {
  return (
    <View
      style={styles.pill}
      accessible
      accessibilityLabel={accessibilityLabel ?? label}
      testID={testID}
    >
      <Ionicons name={icon} size={14} color={colors.text} />
      <Text style={styles.pillText} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function Row({
  icon,
  label,
  subtitle,
  badge = 0,
  disabled = false,
  onPress,
  testID,
}: {
  icon: IconName;
  label: string;
  subtitle?: ReactNode;
  badge?: number;
  disabled?: boolean;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.row, (pressed || disabled) && styles.pressed]}
      testID={testID}
    >
      <Ionicons name={icon} size={22} color={colors.text} />
      <View style={styles.flex}>
        <Text style={styles.rowLabel}>{label}</Text>
        {subtitle}
      </View>
      {badge > 0 ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge > 99 ? '99+' : badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const AVATAR = 96;

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: page.base },
  content: { gap: space[4], paddingHorizontal: space[5], paddingBottom: TAB_BAR_CLEARANCE },
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  hero: { alignItems: 'center', gap: space[2], marginBottom: space[3] },
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
    backgroundColor: colors.ownShift,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space[2],
  },
  initials: { color: colors.ownShiftText, fontSize: 34, fontWeight: '600' },
  name: {
    color: colors.text,
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: space[2],
    marginTop: space[2],
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1],
    maxWidth: '100%',
    paddingHorizontal: space[3],
    paddingVertical: space[1] + 2,
    borderRadius: 999,
    backgroundColor: page.onGlow,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  pillText: { flexShrink: 1, color: colors.text, fontSize: font.size.sm, fontWeight: '500' },
  card: { backgroundColor: colors.bg, borderRadius: radius.card, boxShadow: shadow.md },
  featured: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingHorizontal: space[5],
    paddingVertical: space[5],
  },
  featuredTitle: { color: colors.text, fontSize: font.size.lg, fontWeight: '700' },
  chevron: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menu: { paddingHorizontal: space[5], paddingVertical: space[2] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[4],
    minHeight: minTouchSize + space[3],
  },
  pressed: { opacity: 0.6 },
  rowLabel: { color: colors.text, fontSize: font.size.md, fontWeight: '500' },
  subtitle: { color: colors.textMuted, fontSize: 13 },
  badge: {
    minWidth: 24,
    height: 24,
    paddingHorizontal: space[2],
    borderRadius: 12,
    backgroundColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: colors.bg, fontSize: font.size.xs, fontWeight: '700' },
});
