import {
  endpoints,
  type NotificationPreferences,
  type NotificationPage,
} from '@kvnann/gastroflow-contracts';
import {
  infiniteQueryOptions,
  queryOptions,
  useMutation,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import { api } from '@/lib/api';

/** Notifications loaded per page of the inbox. */
export const inboxPageSize = 20;

export function inboxQuery(businessId: string) {
  return infiniteQueryOptions({
    queryKey: [businessId, 'notifications', 'list'],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      api.call(endpoints.notifications.list, {
        params: { businessId },
        query: { limit: inboxPageSize, ...(pageParam === undefined ? {} : { cursor: pageParam }) },
      }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export function unreadCountQuery(businessId: string) {
  return queryOptions({
    queryKey: [businessId, 'notifications', 'unread-count'],
    queryFn: () => api.call(endpoints.notifications.unreadCount, { params: { businessId } }),
    refetchInterval: 60_000,
  });
}

type Inbox = InfiniteData<NotificationPage, string | undefined>;

/** Marks one notification, or all, as read; the list and badge update at once and roll back on failure. */
export function useMarkRead(businessId: string) {
  const queryClient = useQueryClient();
  const listKey = inboxQuery(businessId).queryKey;
  const countKey = unreadCountQuery(businessId).queryKey;
  return useMutation({
    mutationFn: (body: { ids: string[] } | { all: true }) =>
      api.call(endpoints.notifications.markRead, { params: { businessId }, body }),
    onMutate: async (body) => {
      await queryClient.cancelQueries({ queryKey: [businessId, 'notifications'] });
      const list = queryClient.getQueryData<Inbox>(listKey);
      const count = queryClient.getQueryData<{ count: number }>(countKey);
      const readAt = new Date().toISOString();
      const marks = (item: { id: string; readAt: string | null }): boolean =>
        item.readAt === null && ('all' in body || body.ids.includes(item.id));
      if (list) {
        queryClient.setQueryData<Inbox>(listKey, {
          ...list,
          pages: list.pages.map((page) => ({
            ...page,
            items: page.items.map((item) => (marks(item) ? { ...item, readAt } : item)),
          })),
        });
      }
      if (count) {
        const newlyRead = list
          ? list.pages.reduce((sum, page) => sum + page.items.filter(marks).length, 0)
          : 0;
        queryClient.setQueryData(countKey, {
          count: 'all' in body ? 0 : Math.max(0, count.count - newlyRead),
        });
      }
      return { list, count };
    },
    onError: (_error, _body, previous) => {
      if (previous?.list) queryClient.setQueryData(listKey, previous.list);
      if (previous?.count) queryClient.setQueryData(countKey, previous.count);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: [businessId, 'notifications'] }),
  });
}

/** Same key as the web; user-level, so it survives a business switch. */
export const preferencesQuery = queryOptions({
  queryKey: ['me', 'notification-preferences'],
  queryFn: () => api.call(endpoints.notifications.getPreferences),
});

export function useSavePreferences() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: NotificationPreferences) =>
      api.call(endpoints.notifications.putPreferences, { body }),
    onSuccess: (saved) => {
      queryClient.setQueryData(preferencesQuery.queryKey, saved);
    },
  });
}
