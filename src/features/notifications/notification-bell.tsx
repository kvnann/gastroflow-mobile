import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppContext } from '@/features/context/context-provider';
import { colors, minTouchSize, radius, text } from '@/theme';
import { unreadCountQuery } from './use-notifications';

/** Header entry to the inbox with the unread count; renders nothing without a business. */
export function NotificationBell() {
  const { t } = useTranslation(['notifications', 'app']);
  const router = useRouter();
  const { membership } = useAppContext();
  const businessId = membership?.business.id ?? null;
  const unread = useQuery({ ...unreadCountQuery(businessId ?? ''), enabled: businessId !== null });
  if (businessId === null) return null;
  const count = unread.data?.count ?? 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        count > 0 ? t('app:inbox.bell', { count }) : t('notifications:inbox.title')
      }
      onPress={() => {
        router.push('/notifications');
      }}
      style={styles.bell}
      testID="notification-bell"
    >
      <Text style={text.label}>{t('notifications:inbox.title')}</Text>
      {count > 0 ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText} testID="notification-bell-count">
            {count > 99 ? '99+' : count}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bell: { minHeight: minTouchSize, flexDirection: 'row', alignItems: 'center', gap: 6 },
  badge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: colors.bg, fontSize: 12, fontWeight: '600' },
});
