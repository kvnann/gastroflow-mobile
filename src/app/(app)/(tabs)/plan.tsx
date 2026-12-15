import type { Shift } from '@kvnann/gastroflow-contracts';
import { addDays } from '@kvnann/gastroflow-domain';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, Text } from 'react-native';
import { Button } from '@/components/button';
import type { Anchor } from '@/components/dropdown-menu';
import { Screen } from '@/components/screen';
import { useAccess } from '@/features/access/use-access';
import { errorMessage } from '@/features/auth/auth-errors';
import { formatDayHeading, formatShiftTimes } from '@/features/shifts/format';
import { planRangeQuery } from '@/features/shifts/shift-queries';
import { ShiftActionsMenu, type AssignableMember } from '@/features/shifts/shift-actions-menu';
import { useAssignShift } from '@/features/shifts/use-assign-shift';
import { useStoreToday } from '@/features/shifts/use-store-today';
import { formatViolation } from '@/features/shifts/violations';
import { isWeekPublished, personColorIndex } from '@/features/shifts/calendar-layout';
import { WeekCalendar, type CalendarShiftLabel } from '@/features/shifts/week-calendar';
import { resolveWeekStart, weekRange } from '@/features/shifts/week';
import { useLocale } from '@/lib/use-locale';
import { colors, personColors, text } from '@/theme';

export default function PlanScreen() {
  const { t } = useTranslation(['shifts', 'common', 'errors', 'app', 'stores']);
  const router = useRouter();
  const locale = useLocale();
  const params = useLocalSearchParams<{ week?: string | string[] }>();
  const { businessId, storeId, memberId, today, failed, retry } = useStoreToday();
  const canEdit = useAccess().can('shifts', 'edit');
  const [action, setAction] = useState<{ shift: Shift; anchor: Anchor } | null>(null);
  const actionShift = action?.shift ?? null;
  const weekStart = resolveWeekStart(params.week, today ?? '1970-01-05');
  const range = weekRange(weekStart);
  const plan = useQuery({
    ...planRangeQuery(businessId ?? '', storeId ?? '', range),
    enabled: businessId !== null && storeId !== null && today !== undefined,
    // The shown week stays until the next one has loaded, then slides over.
    placeholderData: keepPreviousData,
  });
  const queryClient = useQueryClient();
  useEffect(() => {
    if (businessId === null || storeId === null || today === undefined) return;
    for (const offset of [-7, 7]) {
      queryClient
        .query(planRangeQuery(businessId, storeId, weekRange(addDays(weekStart, offset))))
        .catch(() => undefined);
    }
  }, [queryClient, businessId, storeId, today, weekStart]);
  const assign = useAssignShift(businessId ?? '', storeId ?? '');
  const roster = useMemo(
    () => new Map((plan.data?.roster ?? []).map((person) => [person.memberId, person])),
    [plan.data],
  );

  if (failed || (plan.isError && plan.data === undefined)) {
    return (
      <Screen edges={['left', 'right']} tabBar>
        <Text style={text.error}>
          {plan.isError ? errorMessage(t, plan.error) : t('app:shifts.loadError')}
        </Text>
        <Button
          label={t('common:retry')}
          variant="secondary"
          onPress={() => {
            if (failed) retry();
            else void plan.refetch();
          }}
        />
      </Screen>
    );
  }
  if (today === undefined || plan.isPending) {
    return (
      <Screen edges={['left', 'right']} tabBar>
        <ActivityIndicator color={colors.primary} accessibilityLabel={t('common:loading')} />
      </Screen>
    );
  }

  const goTo = (week: string): void => {
    router.setParams({ week });
  };
  const nameOf = (id: string | null): string => {
    if (id === null) return t('app:shifts.openShift');
    const person = roster.get(id);
    return person === undefined ? '' : `${person.firstName} ${person.lastName}`;
  };
  const labelOf = (shift: Shift): CalendarShiftLabel => {
    const own = memberId !== null && shift.assigneeMemberId === memberId;
    const open = shift.assigneeMemberId === null;
    const person = open ? undefined : roster.get(shift.assigneeMemberId ?? '');
    return {
      name: own ? t('app:shifts.you') : nameOf(shift.assigneeMemberId),
      short: own
        ? t('app:shifts.you')
        : open
          ? t('app:shifts.openShift')
          : (person?.firstName ?? ''),
      color:
        shift.assigneeMemberId === null
          ? colors.warning
          : (personColors[personColorIndex(shift.assigneeMemberId, personColors.length)] ??
            colors.borderStrong),
      tone: own ? 'own' : open ? 'open' : 'default',
      draft: !shift.published,
    };
  };
  const when = (shift: Shift): string =>
    `${formatDayHeading(shift.date, locale, today)}, ${formatShiftTimes(shift)}`;
  const openDetails = (shift: Shift): void => {
    router.push({
      pathname: '/shift/[shiftId]',
      params: { shiftId: shift.id, businessId: businessId ?? '', storeId: shift.storeId },
    });
  };
  const save = (shift: Shift, member: string | null): void => {
    setAction(null);
    assign.mutate(
      { shift, memberId: member },
      {
        onSuccess: (result) => {
          if (result.warnings.length === 0) return;
          Alert.alert(
            t('app:shifts.actions.warnings'),
            result.warnings.map((warning) => formatViolation(t, warning, locale)).join('\n\n'),
          );
        },
        onError: (error) => {
          Alert.alert(t('app:shifts.actions.failed'), errorMessage(t, error));
        },
      },
    );
  };
  const confirmMarkOpen = (shift: Shift): void => {
    Alert.alert(
      t('app:shifts.actions.confirmMarkOpenTitle'),
      t('app:shifts.actions.confirmMarkOpen', {
        name: nameOf(shift.assigneeMemberId),
        when: when(shift),
      }),
      [
        { text: t('common:cancel'), style: 'cancel' },
        {
          text: t('app:shifts.actions.markOpen'),
          onPress: () => {
            save(shift, null);
          },
        },
      ],
    );
  };
  const confirmAssign = (shift: Shift, member: AssignableMember): void => {
    Alert.alert(
      t('app:shifts.actions.confirmAssignTitle'),
      t('app:shifts.actions.confirmAssign', { name: member.name, when: when(shift) }),
      [
        { text: t('common:cancel'), style: 'cancel' },
        {
          text: t('common:confirm'),
          onPress: () => {
            save(shift, member.memberId);
          },
        },
      ],
    );
  };
  const members: AssignableMember[] =
    actionShift === null
      ? []
      : plan.data.roster
          .filter((person) => person.active && person.memberId !== actionShift.assigneeMemberId)
          .map((person) => ({
            memberId: person.memberId,
            name: `${person.firstName} ${person.lastName}`,
          }));

  return (
    <>
      <WeekCalendar
        weekStart={plan.data.from}
        today={today}
        shifts={plan.data.shifts}
        weekPublished={isWeekPublished(plan.data.plans, plan.data.from)}
        labelOf={labelOf}
        onChangeWeek={(direction) => {
          goTo(addDays(plan.data.from, direction * 7));
        }}
        onPressShift={openDetails}
        onLongPressShift={(shift, anchor) => {
          if (canEdit) setAction({ shift, anchor });
          else openDetails(shift);
        }}
      />
      <ShiftActionsMenu
        anchor={action?.anchor ?? null}
        summary={
          actionShift === null
            ? ''
            : `${nameOf(actionShift.assigneeMemberId)} · ${when(actionShift)}`
        }
        assigned={actionShift?.assigneeMemberId != null}
        members={members}
        onDetails={() => {
          setAction(null);
          if (actionShift !== null) openDetails(actionShift);
        }}
        onMarkOpen={() => {
          setAction(null);
          if (actionShift !== null) confirmMarkOpen(actionShift);
        }}
        onAssign={(member) => {
          setAction(null);
          if (actionShift !== null) confirmAssign(actionShift, member);
        }}
        onClose={() => {
          setAction(null);
        }}
      />
    </>
  );
}
