import { useInfiniteQuery, useQueries, useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/button';
import { useAppContext } from '@/features/context/context-provider';
import { notificationText } from '@/features/notifications/notification-text';
import {
  inboxQuery,
  unreadCountQuery,
  useMarkRead,
} from '@/features/notifications/use-notifications';
import { inboxRoute, inboxStoreSwitch } from '@/features/push/notification-route';
import { storeQuery } from '@/features/shifts/shift-queries';
import { useLocale } from '@/lib/use-locale';
import { colors, minTouchSize, radius, space, text } from '@/theme';

const deviceZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone;

export default function NotificationsScreen() {
  const { t } = useTranslation(['notifications', 'app', 'common']);
  const locale = useLocale();
  const router = useRouter();
  const { membership, storeId: currentStoreId, select } = useAppContext();
  const businessId = membership?.business.id ?? null;
  const inbox = useInfiniteQuery({ ...inboxQuery(businessId ?? ''), enabled: businessId !== null });
  const unread = useQuery({ ...unreadCountQuery(businessId ?? ''), enabled: businessId !== null });
  const markRead = useMarkRead(businessId ?? '');
  const items = useMemo(() => inbox.data?.pages.flatMap((page) => page.items) ?? [], [inbox.data]);
  const storeIds = useMemo(() => [...new Set(items.map((item) => item.payload.storeId))], [items]);
  // Dates are calendar days in the store's zone; the device zone only covers the moment before it loads.
  const zones = useQueries({
    queries: storeIds.map((storeId) => ({
      ...storeQuery(businessId ?? '', storeId),
      enabled: businessId !== null,
    })),
  });
  const zoneOf = (storeId: string): string =>
    zones[storeIds.indexOf(storeId)]?.data?.timezone ?? deviceZone();

  const activeStoreIds =
    membership?.stores.filter((store) => store.status === 'active').map((store) => store.id) ?? [];

  if (businessId === null) {
    return (
      <SafeAreaView style={styles.safe} edges={['bottom', 'left', 'right']}>
        <View style={styles.content}>
          <Text style={text.body} testID="inbox-empty">
            {t('notifications:inbox.empty')}
          </Text>
        </View>
      </SafeAreaView>
    );
  }
  const loading = inbox.isPending;

  return (
    <SafeAreaView style={styles.safe} edges={['bottom', 'left', 'right']}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          (unread.data?.count ?? 0) > 0 ? (
            <Button
              label={t('notifications:inbox.markAllRead')}
              variant="secondary"
              loading={markRead.isPending}
              onPress={() => {
                markRead.mutate({ all: true });
              }}
              testID="inbox-mark-all"
            />
          ) : undefined
        }
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator color={colors.primary} accessibilityLabel={t('common:loading')} />
          ) : inbox.isError ? (
            <View style={styles.gap}>
              <Text style={text.body} testID="inbox-error">
                {t('app:inbox.loadError')}
              </Text>
              <Button
                label={t('common:retry')}
                variant="secondary"
                onPress={() => void inbox.refetch()}
              />
            </View>
          ) : (
            <Text style={text.body} testID="inbox-empty">
              {t('notifications:inbox.empty')}
            </Text>
          )
        }
        ListFooterComponent={
          inbox.hasNextPage ? (
            <Button
              label={t('app:inbox.loadMore')}
              variant="secondary"
              loading={inbox.isFetchingNextPage}
              onPress={() => void inbox.fetchNextPage()}
              testID="inbox-load-more"
            />
          ) : undefined
        }
        renderItem={({ item }) => {
          const { title, body } = notificationText(t, item, locale, zoneOf(item.payload.storeId));
          const isUnread = item.readAt === null;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${isUnread ? `${t('app:inbox.unread')}. ` : ''}${title}. ${body}`}
              onPress={() => {
                if (isUnread) markRead.mutate({ ids: [item.id] });
                const route = inboxRoute(item, businessId);
                const switchTo = inboxStoreSwitch(item, route, currentStoreId, activeStoreIds);
                if (switchTo === null) {
                  router.push(route);
                  return;
                }
                select(businessId, switchTo).then(
                  () => {
                    router.push(route);
                  },
                  () => {
                    Alert.alert(t('app:context.switchFailed'));
                  },
                );
              }}
              style={styles.row}
              testID={`inbox-item-${item.id}`}
            >
              <View style={[styles.dot, isUnread && styles.dotUnread]} />
              <View style={styles.rowText}>
                <Text style={isUnread ? text.label : text.body}>{title}</Text>
                <Text style={text.muted}>{body}</Text>
                <Text style={text.muted}>
                  {new Intl.DateTimeFormat(locale, {
                    dateStyle: 'short',
                    timeStyle: 'short',
                    timeZone: zoneOf(item.payload.storeId),
                  }).format(new Date(item.createdAt))}
                </Text>
              </View>
            </Pressable>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { flexGrow: 1, gap: space[3], padding: space[5] },
  gap: { gap: space[2] },
  row: {
    minHeight: minTouchSize,
    flexDirection: 'row',
    gap: space[3],
    padding: space[3],
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  rowText: { flex: 1, gap: space[1] },
  dot: { width: 10, height: 10, borderRadius: 5, marginTop: 6, backgroundColor: 'transparent' },
  dotUnread: { backgroundColor: colors.primary },
});
