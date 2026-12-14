import type { ShiftClaim } from '@kvnann/gastroflow-contracts';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { useAccess } from '@/features/access/use-access';
import { claimErrorKey, claimViolations } from '@/features/claims/claim-state';
import { claimsQuery, useClaimDecisions } from '@/features/claims/use-claims';
import { errorMessage } from '@/features/auth/auth-errors';
import { useAppContext } from '@/features/context/context-provider';
import { formatShiftTimes, formatShortDate } from '@/features/shifts/format';
import { formatViolation } from '@/features/shifts/violations';
import { useLocale } from '@/lib/use-locale';
import { colors, radius, space, text } from '@/theme';
import NotFoundScreen from '../+not-found';

const REASON_MAX = 200;

function ClaimRow({
  claim,
  busy,
  locked,
  error,
  onApprove,
  onReject,
}: {
  claim: ShiftClaim;
  busy: boolean;
  locked: boolean;
  error: unknown;
  onApprove: () => void;
  onReject: () => void;
}) {
  const { t } = useTranslation(['shifts', 'app', 'errors']);
  const locale = useLocale();
  const violations = claimViolations(error);
  return (
    <View style={styles.card} testID={`claim-${claim.id}`}>
      <Text style={text.title}>
        {formatShortDate(claim.shift.date, locale)}, {formatShiftTimes(claim.shift)}
      </Text>
      <Text style={text.body}>
        {t('shifts:claims.claimant', {
          name: `${claim.claimant.firstName} ${claim.claimant.lastName}`,
        })}
      </Text>
      {error ? (
        <ErrorText message={t(claimErrorKey(error))} testID={`claim-${claim.id}-error`} />
      ) : null}
      {violations.map((violation, index) => (
        <Text key={violation.code + String(index)} style={text.muted}>
          {formatViolation(t, violation, locale)}
        </Text>
      ))}
      <Button
        label={t('shifts:claims.approve')}
        loading={busy}
        disabled={locked}
        onPress={onApprove}
        testID={`claim-${claim.id}-approve`}
      />
      <Button
        label={t('shifts:claims.reject')}
        variant="secondary"
        disabled={busy || locked}
        onPress={onReject}
        testID={`claim-${claim.id}-reject`}
      />
    </View>
  );
}

function ClaimsList({ businessId, storeId }: { businessId: string; storeId: string }) {
  const { t } = useTranslation(['shifts', 'common', 'errors', 'app']);
  const claims = useQuery(claimsQuery(businessId, storeId, 'pending'));
  const { approve, reject } = useClaimDecisions(businessId, storeId);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState('');

  if (claims.isError && claims.data === undefined) {
    return (
      <Screen edges={['bottom', 'left', 'right']}>
        <Text style={text.error}>{errorMessage(t, claims.error)}</Text>
        <Button
          label={t('common:retry')}
          variant="secondary"
          onPress={() => void claims.refetch()}
        />
      </Screen>
    );
  }
  if (claims.isPending) {
    return (
      <Screen edges={['bottom', 'left', 'right']}>
        <ActivityIndicator color={colors.primary} accessibilityLabel={t('common:loading')} />
      </Screen>
    );
  }

  const close = (): void => {
    setRejecting(null);
    setReason('');
    reject.reset();
  };
  return (
    <Screen edges={['bottom', 'left', 'right']}>
      {claims.data.length === 0 ? (
        <Text style={text.body} testID="claims-empty">
          {t('shifts:claims.empty')}
        </Text>
      ) : (
        claims.data.map((claim) => (
          <ClaimRow
            key={claim.id}
            claim={claim}
            busy={approve.isPending && approve.variables === claim.id}
            locked={approve.isPending}
            error={approve.variables === claim.id ? approve.error : null}
            onApprove={() => {
              approve.mutate(claim.id);
            }}
            onReject={() => {
              setRejecting(claim.id);
            }}
          />
        ))
      )}
      <Modal visible={rejecting !== null} transparent animationType="slide" onRequestClose={close}>
        <Pressable
          style={styles.backdrop}
          accessibilityRole="button"
          accessibilityLabel={t('common:close')}
          onPress={close}
        />
        <SafeAreaView
          style={styles.sheet}
          edges={['bottom', 'left', 'right']}
          testID="reject-sheet"
        >
          <Text style={text.title} accessibilityRole="header">
            {t('shifts:claims.reject')}
          </Text>
          <TextField
            label={t('shifts:claims.reason')}
            value={reason}
            onChangeText={setReason}
            maxLength={REASON_MAX}
            multiline
            testID="reject-reason"
          />
          <ErrorText
            message={reject.error ? errorMessage(t, reject.error) : null}
            testID="reject-error"
          />
          <Button
            label={t('shifts:claims.reject')}
            loading={reject.isPending}
            onPress={() => {
              if (rejecting === null) return;
              const trimmed = reason.trim();
              reject.mutate(
                { claimId: rejecting, reason: trimmed === '' ? null : trimmed },
                { onSuccess: close },
              );
            }}
            testID="reject-confirm"
          />
          <Button label={t('common:cancel')} variant="secondary" onPress={close} />
        </SafeAreaView>
      </Modal>
    </Screen>
  );
}

/** Pending shift requests for managers with `shifts: edit`; everyone else gets the not-found page. */
export default function ClaimsScreen() {
  const { membership, storeId } = useAppContext();
  const { t } = useTranslation(['common', 'errors']);
  const access = useAccess();
  const businessId = membership?.business.id ?? null;
  if (businessId === null || storeId === null) return <NotFoundScreen />;
  if (access.failed) {
    return (
      <Screen edges={['bottom', 'left', 'right']}>
        <Text style={text.error}>{t('errors:INTERNAL')}</Text>
        <Button label={t('common:retry')} variant="secondary" onPress={access.retry} />
      </Screen>
    );
  }
  if (!access.ready) {
    return (
      <Screen edges={['bottom', 'left', 'right']}>
        <ActivityIndicator color={colors.primary} />
      </Screen>
    );
  }
  if (!access.can('shifts', 'edit')) return <NotFoundScreen />;
  return <ClaimsList businessId={businessId} storeId={storeId} />;
}

const styles = StyleSheet.create({
  card: {
    gap: space[2],
    padding: space[3],
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: {
    gap: space[3],
    padding: space[5],
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.md,
    borderTopRightRadius: radius.md,
  },
});
