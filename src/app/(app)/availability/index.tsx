import type { MyAvailabilityRequest } from '@kvnann/gastroflow-contracts';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text } from 'react-native';
import { Button } from '@/components/button';
import { GroupedList, GroupedListItem } from '@/components/grouped-list';
import { Screen } from '@/components/screen';
import { errorMessage } from '@/features/auth/auth-errors';
import { myAvailabilityRequestsQuery } from '@/features/availability/availability-queries';
import { sortRequests } from '@/features/availability/request-lists';
import { useAppContext } from '@/features/context/context-provider';
import { formatDayMonth } from '@/features/shifts/format';
import { storeQuery } from '@/features/shifts/shift-queries';
import { useLocale } from '@/lib/use-locale';
import { colors, text } from '@/theme';

function RequestItem({
  request,
  businessId,
}: {
  request: MyAvailabilityRequest;
  businessId: string;
}) {
  const { t } = useTranslation(['availability', 'app']);
  const router = useRouter();
  const locale = useLocale();
  const store = useQuery(storeQuery(businessId, request.storeId));
  // The deadline is the store's wall-clock time; the device zone only covers the moment before it loads.
  const deadline = new Intl.DateTimeFormat(locale, {
    dateStyle: 'short',
    timeStyle: 'short',
    ...(store.data ? { timeZone: store.data.timezone } : {}),
  }).format(new Date(request.deadline));
  const state =
    request.status === 'closed'
      ? t('availability:status.closed')
      : request.myResponse === null
        ? t('app:availability.notAnswered')
        : t('availability:status.open');
  return (
    <GroupedListItem
      icon={request.status === 'open' ? 'calendar-outline' : 'checkmark-circle-outline'}
      title={`${formatDayMonth(request.from, locale)} – ${formatDayMonth(request.to, locale)} · ${request.storeName}`}
      subtitle={`${state} · ${t('availability:requests.deadline', { deadline })}`}
      onPress={() => {
        router.push({
          pathname: '/availability/[requestId]',
          params: { requestId: request.id, businessId, storeId: request.storeId },
        });
      }}
      testID={`availability-${request.id}`}
    />
  );
}

export default function AvailabilityListScreen() {
  const { t } = useTranslation(['availability', 'common', 'errors']);
  const { membership } = useAppContext();
  const businessId = membership?.business.id ?? null;
  const requests = useQuery({
    ...myAvailabilityRequestsQuery(businessId ?? ''),
    enabled: businessId !== null,
  });
  const sorted = useMemo(() => sortRequests(requests.data ?? []), [requests.data]);

  return (
    <Screen edges={['bottom', 'left', 'right']} alignTop>
      {requests.isPending ? (
        <ActivityIndicator color={colors.primary} accessibilityLabel={t('common:loading')} />
      ) : requests.isError && requests.data === undefined ? (
        <>
          <Text style={text.error}>{errorMessage(t, requests.error)}</Text>
          <Button
            label={t('common:retry')}
            variant="secondary"
            onPress={() => void requests.refetch()}
          />
        </>
      ) : sorted.length === 0 || businessId === null ? (
        <Text style={text.body} testID="availability-empty">
          {t('availability:requests.empty')}
        </Text>
      ) : (
        <GroupedList testID="availability-list">
          {sorted.map((request) => (
            <RequestItem key={request.id} request={request} businessId={businessId} />
          ))}
        </GroupedList>
      )}
    </Screen>
  );
}
