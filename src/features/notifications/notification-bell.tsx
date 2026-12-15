import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppContext } from '@/features/context/context-provider';
import { colors, minTouchSize } from '@/theme';
import { unreadCountQuery } from './use-notifications';

/** Header entry to the inbox with the unread count; renders nothing without a business. */
export function NotificationBell({ color = colors.text }: { color?: string }) {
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
      <Ionicons name="notifications-outline" size={26} color={color} />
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
  bell: {
    width: minTouchSize,
    height: minTouchSize,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 6,
    right: 4,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: colors.bg,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: colors.bg, fontSize: 10, fontWeight: '600' },
});
