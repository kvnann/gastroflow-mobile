import { ApiError } from '@kvnann/gastroflow-contracts';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { ClaimBanner } from '@/features/claims/claim-banner';
import type { ClaimOutcome } from '@/features/claims/claim-state';
import { ClaimControl } from '@/features/claims/open-shift-card';
import { openShiftsQuery } from '@/features/claims/use-claims';
import { errorMessage } from '@/features/auth/auth-errors';
import { useAppContext } from '@/features/context/context-provider';
import { planContextSwitch } from '@/features/context/resolve-context';
import {
  formatDayHeading,
  formatHours,
  formatShiftTimes,
  shiftMinutes,
} from '@/features/shifts/format';
import { planRangeQuery, shiftQuery } from '@/features/shifts/shift-queries';
import { useStoreToday } from '@/features/shifts/use-store-today';
import { useLocale } from '@/lib/use-locale';
import { colors, radius, space, text } from '@/theme';

function single(param: string | string[] | undefined): string | undefined {
  return typeof param === 'string' && param !== '' ? param : undefined;
}

function Field({ label, value, testID }: { label: string; value: string; testID?: string }) {
  return (
    <View style={styles.field} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={text.muted}>{label}</Text>
      <Text style={text.body} testID={testID}>
        {value}
      </Text>
    </View>
  );
}

function Loading() {
  const { t } = useTranslation('common');
  return (
    <Screen edges={['bottom', 'left', 'right']}>
      <ActivityIndicator color={colors.primary} accessibilityLabel={t('loading')} />
    </Screen>
  );
}

function Unavailable({ message }: { message: string }) {
  const { t } = useTranslation('common');
  const router = useRouter();
  return (
    <Screen edges={['bottom', 'left', 'right']}>
      <Text style={text.body} testID="shift-unavailable">
        {message}
      </Text>
      <Button
        label={t('back')}
        variant="secondary"
        onPress={() => {
          if (router.canGoBack()) router.back();
          else router.replace('/');
        }}
      />
    </Screen>
  );
}

/**
 * Shift detail, also the target of `gastroflow://shift/<id>?businessId=…&storeId=…`: when the link
 * names another business or store the app switches to it first.
 */
export default function ShiftDetailScreen() {
  const { t } = useTranslation(['shifts', 'common', 'errors', 'stores', 'app']);
  const locale = useLocale();
  const params = useLocalSearchParams<{
    shiftId?: string | string[];
    businessId?: string | string[];
    storeId?: string | string[];
  }>();
  const shiftId = single(params.shiftId);
  const requested = { businessId: single(params.businessId), storeId: single(params.storeId) };
  const { status, memberships, membership, storeId: currentStoreId, select } = useAppContext();
  const current =
    membership && currentStoreId
      ? { businessId: membership.business.id, storeId: currentStoreId }
      : null;
  const plan = planContextSwitch(memberships, current, requested);

  const target = plan.kind === 'switch' ? plan : null;
  const targetBusinessId = target?.businessId;
  const targetStoreId = target?.storeId;
  const [switchFailed, setSwitchFailed] = useState(false);
  useEffect(() => {
    if (status === 'ready' && targetBusinessId !== undefined && targetStoreId !== undefined) {
      select(targetBusinessId, targetStoreId).catch(() => {
        setSwitchFailed(true);
      });
    }
  }, [status, targetBusinessId, targetStoreId, select]);

  const [outcome, setOutcome] = useState<ClaimOutcome | null>(null);
  const { memberId, today } = useStoreToday();
  const businessId = current?.businessId ?? null;
  const storeId = current?.storeId ?? null;
  const ready = status === 'ready' && plan.kind === 'none' && shiftId !== undefined;
  const shift = useQuery({
    ...shiftQuery(businessId ?? '', storeId ?? '', shiftId ?? ''),
    enabled: ready && businessId !== null && storeId !== null,
  });
  const date = shift.data?.date ?? '';
  const needsRoster =
    shift.data?.assigneeMemberId != null && shift.data.assigneeMemberId !== memberId;
  const roster = useQuery({
    ...planRangeQuery(businessId ?? '', storeId ?? '', { from: date, to: date }),
    enabled: ready && shift.isSuccess && needsRoster,
  });

  const isOpen = shift.data?.assigneeMemberId === null && shift.data.published;
  const openShifts = useQuery({
    ...openShiftsQuery(businessId ?? '', storeId ?? '', { from: date, to: date }),
    enabled: ready && isOpen && businessId !== null && storeId !== null,
  });

  if (status === 'loading' || status === 'error') return <Loading />;
  if (
    plan.kind === 'unavailable' ||
    (plan.kind === 'switch' && switchFailed) ||
    shiftId === undefined ||
    membership === null
  ) {
    return <Unavailable message={t('app:shifts.detail.notFound')} />;
  }
  if (plan.kind === 'switch') return <Loading />;
  if (shift.isError) {
    const gone = shift.error instanceof ApiError && shift.error.status === 404;
    return (
      <Unavailable
        message={gone ? t('app:shifts.detail.notFound') : errorMessage(t, shift.error)}
      />
    );
  }
  if (!shift.data || today === undefined) return <Loading />;

  const data = shift.data;
  const storeName = membership.stores.find((store) => store.id === data.storeId)?.name ?? '';
  const own = memberId !== null && data.assigneeMemberId === memberId;
  const person = roster.data?.roster.find((entry) => entry.memberId === data.assigneeMemberId);
  const assignee =
    data.assigneeMemberId === null
      ? t('app:shifts.openShift')
      : own
        ? t('app:shifts.you')
        : person
          ? `${person.firstName} ${person.lastName}`
          : '…';

  const openItem = openShifts.data?.items.find((entry) => entry.shift.id === data.id);

  return (
    <Screen edges={['bottom', 'left', 'right']}>
      <Text style={text.title} accessibilityRole="header" testID="shift-date">
        {formatDayHeading(data.date, locale, today)}
      </Text>
      {data.published ? null : (
        <Text style={text.label} accessibilityLabel={t('shifts:grid.draft')} testID="shift-draft">
          {t('shifts:grid.draft')}
        </Text>
      )}
      <View style={[styles.card, data.assigneeMemberId === null && data.published && styles.open]}>
        <Field
          label={t('app:shifts.detail.time')}
          value={`${formatShiftTimes(data)} · ${formatHours(shiftMinutes(data), locale)}`}
          testID="shift-time"
        />
        <Field
          label={t('app:shifts.detail.break')}
          value={t('shifts:myShifts.breakMinutes', { minutes: data.plannedBreakMinutes })}
          testID="shift-break"
        />
        <Field label={t('app:shifts.detail.store')} value={storeName} testID="shift-store" />
        <Field label={t('app:shifts.detail.assignee')} value={assignee} testID="shift-assignee" />
        {data.description ? (
          <Field
            label={t('app:shifts.detail.note')}
            value={data.description}
            testID="shift-description"
          />
        ) : null}
      </View>
      {openItem && businessId !== null && storeId !== null && openShifts.data ? (
        <ClaimControl
          item={openItem}
          claimMode={openShifts.data.claimMode}
          businessId={businessId}
          storeId={storeId}
          testID="shift-claim"
          onOutcome={setOutcome}
        />
      ) : null}
      <ClaimBanner outcome={outcome} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space[3],
    padding: space[4],
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  open: { backgroundColor: colors.openShift },
  field: { gap: space[1] },
});
