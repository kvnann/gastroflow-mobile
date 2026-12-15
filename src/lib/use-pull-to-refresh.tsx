import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { Platform, RefreshControl } from 'react-native';
import { colors, page } from '@/theme';

/**
 * Pull-to-refresh that refetches every query the screen shows, with a spinner in the brand
 * colour (`tint` for a dark background). `topInset` moves the Android spinner below the
 * status bar when content starts under it.
 */
export function usePullToRefresh(topInset = 0, tint: string = colors.primary) {
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void queryClient.refetchQueries({ type: 'active' }).finally(() => {
      setRefreshing(false);
    });
  }, [queryClient]);

  return {
    refreshControl: (
      <RefreshControl
        refreshing={refreshing}
        onRefresh={onRefresh}
        tintColor={tint}
        colors={[tint]}
        progressBackgroundColor={page.base}
        progressViewOffset={Platform.OS === 'android' ? topInset + 24 : undefined}
      />
    ),
    overScrollMode: 'always' as const,
    alwaysBounceVertical: true,
  };
}
