import type { Membership } from '@kvnann/gastroflow-contracts';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';
import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { Sheet } from '@/components/sheet';
import { TextField } from '@/components/text-field';
import { errorMessage } from '@/features/auth/auth-errors';
import { storeQuery } from '@/features/shifts/shift-queries';
import { text } from '@/theme';
import { myContractsQuery, useRequestAbsence } from './absence-queries';
import { DateField } from './date-field';
import { StoreChoice } from './store-choice';
import { useHolidays } from './use-holidays';
import { vacationPreview, workingWeekdaysOn } from './vacation-preview';
import { formatHoliday } from './holiday-format';

/**
 * Request vacation for a range of days. The preview counts with the contract's weekdays and the
 * store region's holidays; the server's count replaces it once the request is saved.
 */
export function RequestVacationSheet({
  visible,
  businessId,
  membership,
  initialStoreId,
  today,
  onClose,
}: {
  visible: boolean;
  businessId: string;
  membership: Membership;
  initialStoreId: string;
  today: string;
  onClose: () => void;
}) {
  const { t } = useTranslation(['absences', 'holidays', 'app', 'common', 'errors']);
  const [storeId, setStoreId] = useState(initialStoreId);
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [note, setNote] = useState('');
  const request = useRequestAbsence(businessId);
  const store = useQuery({ ...storeQuery(businessId, storeId), enabled: visible });
  const contracts = useQuery({
    ...myContractsQuery(businessId, membership.memberId),
    enabled: visible,
  });
  const range = from <= to ? { from, to } : { from, to: from };
  const { holidays, ready } = useHolidays(store.data?.region, range.from, range.to);
  const weekdays = contracts.data ? workingWeekdaysOn(contracts.data, range.from, range.to) : null;
  const preview =
    ready && weekdays !== null
      ? vacationPreview({ ...range, workingWeekdays: weekdays, holidays })
      : null;

  const close = (): void => {
    request.reset();
    onClose();
  };
  return (
    <Sheet
      visible={visible}
      title={t('absences:dialog.request')}
      onClose={close}
      testID="request-vacation-sheet"
    >
      <StoreChoice
        label={t('app:vacation.store')}
        stores={membership.stores}
        value={storeId}
        onChange={setStoreId}
      />
      <DateField
        label={t('absences:dialog.from')}
        value={from}
        today={today}
        onChange={(date) => {
          setFrom(date);
          if (date > to) setTo(date);
        }}
        testID="vacation-from"
      />
      <DateField
        label={t('absences:dialog.to')}
        value={to}
        today={today}
        onChange={setTo}
        testID="vacation-to"
      />
      {preview === null ? null : (
        <>
          <Text style={text.label} accessibilityLiveRegion="polite" testID="vacation-preview-days">
            {t('absences:dialog.countedDays', { count: preview.days })}
          </Text>
          {preview.holidaysInside.length === 0 ? null : (
            <Text style={text.muted} testID="vacation-preview-holidays">
              {t('absences:dialog.holidaysInside', {
                holidays: preview.holidaysInside
                  .map((holiday) => formatHoliday(t, holiday))
                  .join(', '),
              })}
            </Text>
          )}
        </>
      )}
      <TextField
        label={t('absences:dialog.note')}
        value={note}
        onChangeText={setNote}
        maxLength={500}
        multiline
        testID="vacation-note"
      />
      <ErrorText
        message={request.error ? errorMessage(t, request.error) : null}
        testID="vacation-error"
      />
      <Button
        label={t('absences:dialog.request')}
        loading={request.isPending}
        disabled={from > to}
        onPress={() => {
          const trimmed = note.trim();
          request.mutate(
            { storeId, type: 'vacation', from, to, note: trimmed === '' ? null : trimmed },
            {
              onSuccess: () => {
                setNote('');
                close();
              },
            },
          );
        }}
        testID="vacation-submit"
      />
      <Button label={t('common:cancel')} variant="secondary" onPress={close} />
    </Sheet>
  );
}
