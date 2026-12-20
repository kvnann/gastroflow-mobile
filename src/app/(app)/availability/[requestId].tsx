import type { AvailabilityDay, MyAvailabilityRequest } from '@kvnann/gastroflow-contracts';
import { daysBetween, addDays } from '@kvnann/gastroflow-domain';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useNavigation, usePreventRemove } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { errorMessage } from '@/features/auth/auth-errors';
import {
  addRange,
  copyPreviousWeek,
  initialDays,
  removeRange,
  setKind,
  toRequest,
  weekOf,
} from '@/features/availability/availability-form-state';
import {
  myAvailabilityRequestsQuery,
  useSubmitAvailability,
} from '@/features/availability/availability-queries';
import { DayRow } from '@/features/availability/day-row';
import { RangePicker } from '@/features/availability/range-picker';
import { formatWeekRange } from '@/features/shifts/format';
import { storeQuery } from '@/features/shifts/shift-queries';
import { useLocale } from '@/lib/use-locale';
import { colors, space, text } from '@/theme';
import NotFoundScreen from '../../+not-found';

const NOTE_MAX = 500;

function AvailabilityForm({
  request,
  businessId,
}: {
  request: MyAvailabilityRequest;
  businessId: string;
}) {
  const { t } = useTranslation(['availability', 'app', 'common', 'errors']);
  const locale = useLocale();
  const navigation = useNavigation();
  const store = useQuery(storeQuery(businessId, request.storeId));
  const submit = useSubmitAvailability(businessId, request.storeId, request.id);
  // All weeks live in one list, so switching weeks never loses input.
  const [days, setDays] = useState<AvailabilityDay[]>(() =>
    initialDays(request, request.myResponse?.days ?? null),
  );
  const [note, setNote] = useState(request.myResponse?.note ?? '');
  const [saved, setSaved] = useState({ days, note });
  const [week, setWeek] = useState(0);
  const [pickerDate, setPickerDate] = useState<string | null>(null);
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);

  const weeks = (daysBetween(request.from, request.to) + 1) / 7;
  const readOnly = request.status === 'closed';
  const dirty = !readOnly && (days !== saved.days || note !== saved.note);

  usePreventRemove(dirty, ({ data }) => {
    Alert.alert(t('app:availability.leaveTitle'), t('app:availability.leaveMessage'), [
      { text: t('app:availability.stay'), style: 'cancel' },
      {
        text: t('app:availability.leave'),
        style: 'destructive',
        onPress: () => {
          navigation.dispatch(data.action);
        },
      },
    ]);
  });

  const closePicker = (): void => {
    setPickerDate(null);
    setRangeError(null);
  };
  const edit = (next: AvailabilityDay[]): void => {
    setDays(next);
    setJustSaved(false);
  };
  const weekStart = addDays(request.from, week * 7);
  const submittedAt = request.myResponse
    ? new Intl.DateTimeFormat(locale, {
        dateStyle: 'short',
        timeStyle: 'short',
        ...(store.data ? { timeZone: store.data.timezone } : {}),
      }).format(new Date(request.myResponse.updatedAt))
    : null;

  return (
    <Screen edges={['bottom', 'left', 'right']} alignTop>
      <Text style={text.title} accessibilityRole="header">
        {request.storeName}
      </Text>
      {request.note ? <Text style={text.body}>{request.note}</Text> : null}
      {readOnly ? (
        <Text style={text.muted} testID="availability-read-only">
          {t('availability:form.readOnly')}
        </Text>
      ) : null}
      {submittedAt === null ? null : (
        <Text style={text.muted} testID="availability-submitted">
          {t('availability:form.submitted', { time: submittedAt })}
        </Text>
      )}
      <View style={styles.weekBar}>
        <View style={styles.weekButton}>
          <Button
            label={t('app:availability.previousWeek')}
            variant="secondary"
            disabled={week === 0}
            onPress={() => {
              setWeek(week - 1);
            }}
            testID="availability-previous-week"
          />
        </View>
        <Text style={[text.label, styles.weekLabel]} accessibilityRole="header">
          {t('app:availability.week', { current: week + 1, total: weeks })}
          {'\n'}
          {formatWeekRange(weekStart, locale)}
        </Text>
        <View style={styles.weekButton}>
          <Button
            label={t('app:availability.nextWeek')}
            variant="secondary"
            disabled={week === weeks - 1}
            onPress={() => {
              setWeek(week + 1);
            }}
            testID="availability-next-week"
          />
        </View>
      </View>
      {readOnly || week === 0 ? null : (
        <Button
          label={t('availability:form.copyPreviousWeek')}
          variant="secondary"
          onPress={() => {
            edit(copyPreviousWeek(days, week));
          }}
          testID="availability-copy-week"
        />
      )}
      {weekOf(days, week).map((day) => (
        <DayRow
          key={day.date}
          day={day}
          readOnly={readOnly}
          onKind={(kind) => {
            edit(setKind(days, day.date, kind));
          }}
          onAddRange={() => {
            setPickerDate(day.date);
          }}
          onRemoveRange={(index) => {
            edit(removeRange(days, day.date, index));
          }}
        />
      ))}
      <ErrorText
        message={submit.error ? errorMessage(t, submit.error) : null}
        testID="availability-error"
      />
      {readOnly ? null : (
        <>
          <TextField
            label={t('app:availability.note')}
            value={note}
            onChangeText={(value) => {
              setNote(value);
              setJustSaved(false);
            }}
            maxLength={NOTE_MAX}
            multiline
            testID="availability-note"
          />
          {justSaved ? (
            <Text style={text.label} accessibilityLiveRegion="polite" testID="availability-saved">
              {t('availability:form.saved')}
            </Text>
          ) : null}
          <Button
            label={t('availability:form.submit')}
            loading={submit.isPending}
            disabled={submit.isPending}
            onPress={() => {
              if (submit.isPending) return;
              setJustSaved(false);
              submit.mutate(toRequest(days, note, request.myResponse?.version), {
                onSuccess: () => {
                  setSaved({ days, note });
                  setJustSaved(true);
                },
              });
            }}
            testID="availability-submit"
          />
        </>
      )}
      <RangePicker
        visible={pickerDate !== null}
        error={rangeError}
        onClose={closePicker}
        onAdd={(range) => {
          if (pickerDate === null) return;
          const result = addRange(days, pickerDate, range);
          if (result.ok) {
            edit(result.days);
            closePicker();
          } else {
            setRangeError(t(`app:availability.range.${result.reason}`));
          }
        }}
      />
    </Screen>
  );
}

/** The form of one availability request; the request is read from the list the hub and push also use. */
export default function AvailabilityFormScreen() {
  const { requestId, businessId } = useLocalSearchParams<{
    requestId: string;
    businessId: string;
    storeId: string;
  }>();
  const { t } = useTranslation(['common', 'errors']);
  const requests = useQuery(myAvailabilityRequestsQuery(businessId));
  if (requests.isPending) {
    return (
      <Screen edges={['bottom', 'left', 'right']}>
        <ActivityIndicator color={colors.primary} accessibilityLabel={t('common:loading')} />
      </Screen>
    );
  }
  if (requests.data === undefined) {
    return (
      <Screen edges={['bottom', 'left', 'right']}>
        <Text style={text.error}>{errorMessage(t, requests.error)}</Text>
        <Button
          label={t('common:retry')}
          variant="secondary"
          onPress={() => void requests.refetch()}
        />
      </Screen>
    );
  }
  const request = requests.data.find((entry) => entry.id === requestId);
  if (request === undefined) return <NotFoundScreen />;
  return <AvailabilityForm key={request.id} request={request} businessId={businessId} />;
}

const styles = StyleSheet.create({
  weekBar: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  weekButton: { flex: 1 },
  weekLabel: { flex: 2, textAlign: 'center' },
});
