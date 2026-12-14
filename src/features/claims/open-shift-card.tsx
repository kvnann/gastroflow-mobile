import type { ClaimMode, OpenShift } from '@kvnann/gastroflow-contracts';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import {
  formatDayHeading,
  formatHours,
  formatShiftTimes,
  formatShortDate,
  shiftMinutes,
} from '@/features/shifts/format';
import { formatViolation } from '@/features/shifts/violations';
import { useLocale } from '@/lib/use-locale';
import { colors, radius, space, text } from '@/theme';
import { claimButtonState, claimErrorKey, claimViolations } from './claim-state';
import { useClaimActions } from './use-claims';

interface ClaimControlProps {
  item: OpenShift;
  claimMode: ClaimMode;
  businessId: string;
  storeId: string;
  testID: string;
}

/** Claim, requested (with withdraw), taken or blocked: the one control of an open shift. */
export function ClaimControl({ item, claimMode, businessId, storeId, testID }: ClaimControlProps) {
  const { t } = useTranslation(['shifts', 'app', 'errors', 'common']);
  const locale = useLocale();
  const { claim, withdraw } = useClaimActions(businessId, storeId);
  const [confirming, setConfirming] = useState(false);
  const state = claimButtonState(item, claimMode);
  const failure = claim.error ?? withdraw.error;
  const violations = claimViolations(failure);

  return (
    <View style={styles.control}>
      {state.kind === 'blocked'
        ? state.blockers.map((blocker, index) => (
            <Text
              key={blocker.code + String(index)}
              style={text.muted}
              testID={`${testID}-blocker`}
            >
              {formatViolation(t, blocker, locale)}
            </Text>
          ))
        : null}
      {state.kind === 'taken' ? (
        <Text style={text.label} testID={`${testID}-taken`}>
          {t(state.label)}
        </Text>
      ) : null}
      {state.kind === 'claim' || state.kind === 'blocked' ? (
        <Button
          label={t(state.kind === 'blocked' ? 'shifts:claims.claim' : state.label)}
          disabled={state.kind === 'blocked'}
          onPress={() => {
            claim.reset();
            setConfirming(true);
          }}
          testID={`${testID}-claim`}
        />
      ) : null}
      {state.kind === 'requested' && item.myClaim ? (
        <>
          <Text style={text.label} testID={`${testID}-requested`}>
            {t(state.label)}
          </Text>
          <Button
            label={t('shifts:claims.withdraw')}
            variant="secondary"
            loading={withdraw.isPending}
            onPress={() => {
              if (item.myClaim) withdraw.mutate(item.myClaim.id);
            }}
            testID={`${testID}-withdraw`}
          />
        </>
      ) : null}
      {!confirming && failure ? (
        <ErrorText message={t(claimErrorKey(failure))} testID={`${testID}-error`} />
      ) : null}
      {!confirming
        ? violations.map((violation, index) => (
            <Text key={violation.code + String(index)} style={text.muted}>
              {formatViolation(t, violation, locale)}
            </Text>
          ))
        : null}
      <Modal
        visible={confirming}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setConfirming(false);
        }}
      >
        <Pressable
          style={styles.backdrop}
          accessibilityRole="button"
          accessibilityLabel={t('common:close')}
          onPress={() => {
            setConfirming(false);
          }}
        />
        <SafeAreaView style={styles.sheet} edges={['bottom', 'left', 'right']} testID="claim-sheet">
          <Text style={text.title} accessibilityRole="header">
            {t(
              claimMode === 'instant'
                ? 'app:claims.confirmTitle'
                : 'app:claims.confirmRequestTitle',
            )}
          </Text>
          <Text style={text.body}>
            {formatShortDate(item.shift.date, locale)}
            {', '}
            {formatShiftTimes(item.shift)}
          </Text>
          <Text style={text.muted}>
            {t(
              claimMode === 'instant'
                ? 'shifts:openShifts.instantHint'
                : 'shifts:openShifts.approvalHint',
            )}
          </Text>
          <ErrorText
            message={claim.error ? t(claimErrorKey(claim.error)) : null}
            testID="claim-sheet-error"
          />
          {violations.map((violation, index) => (
            <Text key={violation.code + String(index)} style={text.muted}>
              {formatViolation(t, violation, locale)}
            </Text>
          ))}
          <Button
            label={t(claimMode === 'instant' ? 'shifts:claims.claim' : 'shifts:claims.request')}
            loading={claim.isPending}
            onPress={() => {
              claim.mutate(item.shift.id, {
                onSuccess: () => {
                  setConfirming(false);
                },
              });
            }}
            testID="claim-confirm"
          />
          <Button
            label={t('common:cancel')}
            variant="secondary"
            onPress={() => {
              setConfirming(false);
            }}
            testID="claim-cancel"
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}

interface OpenShiftCardProps extends Omit<ClaimControlProps, 'testID'> {
  today: string;
  onPress: () => void;
}

/** An open shift with its day, times, claim mode hint and claim control. */
export function OpenShiftCard({ item, claimMode, today, onPress, ...ids }: OpenShiftCardProps) {
  const { t } = useTranslation('shifts');
  const locale = useLocale();
  const { shift } = item;
  const times = formatShiftTimes(shift);
  const hours = formatHours(shiftMinutes(shift), locale);
  return (
    <View style={styles.card} testID={`open-shift-${shift.id}`}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${formatDayHeading(shift.date, locale, today)}, ${times}, ${hours}`}
        onPress={onPress}
        style={styles.main}
        testID={`open-shift-${shift.id}-open`}
      >
        <Text style={text.muted}>{formatDayHeading(shift.date, locale, today)}</Text>
        <Text style={text.title}>{times}</Text>
        <Text style={text.body}>{hours}</Text>
        {shift.description ? <Text style={text.body}>{shift.description}</Text> : null}
        <Text style={text.muted}>
          {t(claimMode === 'instant' ? 'openShifts.instantHint' : 'openShifts.approvalHint')}
        </Text>
      </Pressable>
      <ClaimControl item={item} claimMode={claimMode} testID={`open-shift-${shift.id}`} {...ids} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space[3],
    padding: space[3],
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    backgroundColor: colors.openShift,
  },
  main: { gap: space[1] },
  control: { gap: space[2] },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: {
    gap: space[3],
    padding: space[5],
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.md,
    borderTopRightRadius: radius.md,
  },
});
