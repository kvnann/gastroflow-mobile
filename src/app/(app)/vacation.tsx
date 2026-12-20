import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import {
  myAbsencesQuery,
  useWithdrawAbsence,
  vacationBalanceQuery,
} from '@/features/absences/absence-queries';
import { BalanceCard } from '@/features/absences/balance-card';
import { MyAbsenceRow } from '@/features/absences/my-absence-row';
import { ReportSickSheet } from '@/features/absences/report-sick-sheet';
import { RequestVacationSheet } from '@/features/absences/request-vacation-sheet';
import { errorMessage } from '@/features/auth/auth-errors';
import { useStoreToday } from '@/features/shifts/use-store-today';
import { useAppContext } from '@/features/context/context-provider';
import { colors, space, text } from '@/theme';

/** The person's vacation balance, own absences, and the entry points to request vacation or report sick. */
export default function VacationScreen() {
  const { t } = useTranslation(['absences', 'app', 'common', 'errors']);
  const { membership, storeId } = useAppContext();
  const { businessId, today, failed, retry } = useStoreToday();
  const currentYear = today === undefined ? null : Number(today.slice(0, 4));
  // Year offset: 0 is the store's current year, 1 the next one.
  const [offset, setOffset] = useState<0 | 1>(0);
  const [sheet, setSheet] = useState<'vacation' | 'sick' | null>(null);
  const year = (currentYear ?? 0) + offset;
  const enabled = businessId !== null && currentYear !== null;
  const balance = useQuery({ ...vacationBalanceQuery(businessId ?? '', year), enabled });
  const absences = useQuery({ ...myAbsencesQuery(businessId ?? '', year), enabled });
  const withdraw = useWithdrawAbsence(businessId ?? '');
  const sorted = useMemo(
    () => [...(absences.data ?? [])].sort((a, b) => b.from.localeCompare(a.from)),
    [absences.data],
  );

  if (businessId === null || membership === null || storeId === null) {
    return (
      <Screen edges={['bottom', 'left', 'right']} alignTop>
        <Text style={text.body}>{t('app:vacation.noBusiness')}</Text>
      </Screen>
    );
  }
  if (failed) {
    return (
      <Screen edges={['bottom', 'left', 'right']} alignTop>
        <Text style={text.error}>{t('errors:INTERNAL')}</Text>
        <Button label={t('common:retry')} variant="secondary" onPress={retry} />
      </Screen>
    );
  }
  if (today === undefined || currentYear === null) {
    return (
      <Screen edges={['bottom', 'left', 'right']} alignTop>
        <ActivityIndicator color={colors.primary} accessibilityLabel={t('common:loading')} />
      </Screen>
    );
  }

  return (
    <Screen edges={['bottom', 'left', 'right']} alignTop>
      <View style={styles.years}>
        {([0, 1] as const).map((step) => (
          <View key={step} style={styles.year}>
            <Button
              label={t('absences:balance.year', { year: currentYear + step })}
              variant="secondary"
              selected={offset === step}
              onPress={() => {
                setOffset(step);
              }}
              testID={`vacation-year-${String(step)}`}
            />
          </View>
        ))}
      </View>
      {balance.isError ? (
        <Text style={text.error} testID="balance-error">
          {errorMessage(t, balance.error)}
        </Text>
      ) : balance.data ? (
        <BalanceCard balance={balance.data} />
      ) : (
        <ActivityIndicator color={colors.primary} accessibilityLabel={t('common:loading')} />
      )}
      <Button
        label={t('absences:dialog.request')}
        onPress={() => {
          setSheet('vacation');
        }}
        testID="vacation-request"
      />
      <Button
        label={t('absences:reportSick.action')}
        variant="secondary"
        onPress={() => {
          setSheet('sick');
        }}
        testID="vacation-report-sick"
      />
      <Text style={text.title} accessibilityRole="header">
        {t('absences:title')}
      </Text>
      {absences.isError ? (
        <>
          <Text style={text.error}>{errorMessage(t, absences.error)}</Text>
          <Button
            label={t('common:retry')}
            variant="secondary"
            onPress={() => void absences.refetch()}
          />
        </>
      ) : sorted.length === 0 && absences.isSuccess ? (
        <Text style={text.body} testID="absences-empty">
          {t('app:vacation.empty')}
        </Text>
      ) : (
        sorted.map((absence) => (
          <MyAbsenceRow
            key={absence.id}
            absence={absence}
            busy={withdraw.isPending && withdraw.variables.absenceId === absence.id}
            error={withdraw.variables?.absenceId === absence.id ? withdraw.error : null}
            onWithdraw={() => {
              withdraw.mutate({ absenceId: absence.id, version: absence.version });
            }}
          />
        ))
      )}
      <RequestVacationSheet
        visible={sheet === 'vacation'}
        businessId={businessId}
        membership={membership}
        initialStoreId={storeId}
        today={today}
        onClose={() => {
          setSheet(null);
        }}
      />
      <ReportSickSheet
        visible={sheet === 'sick'}
        businessId={businessId}
        membership={membership}
        initialStoreId={storeId}
        today={today}
        onClose={() => {
          setSheet(null);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  years: { flexDirection: 'row', gap: space[2] },
  year: { flex: 1 },
});
