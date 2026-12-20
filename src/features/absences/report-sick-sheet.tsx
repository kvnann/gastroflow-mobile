import type { Membership } from '@kvnann/gastroflow-contracts';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';
import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { Sheet } from '@/components/sheet';
import { TextField } from '@/components/text-field';
import { errorMessage } from '@/features/auth/auth-errors';
import { text } from '@/theme';
import { useRequestAbsence } from './absence-queries';
import { DateField } from './date-field';
import { StoreChoice } from './store-choice';
import { checkSickReport } from './vacation-preview';

/** Report sick from today on; the manager confirms. No reason or certificate is asked for. */
export function ReportSickSheet({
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
  const { t } = useTranslation(['absences', 'app', 'common', 'errors']);
  const [storeId, setStoreId] = useState(initialStoreId);
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [note, setNote] = useState('');
  const [done, setDone] = useState(false);
  const report = useRequestAbsence(businessId);
  const problem = checkSickReport({ from, to, today });

  const close = (): void => {
    report.reset();
    setDone(false);
    onClose();
  };
  return (
    <Sheet
      visible={visible}
      title={t('absences:reportSick.title')}
      onClose={close}
      testID="report-sick-sheet"
    >
      {done ? (
        <>
          <Text style={text.body} accessibilityLiveRegion="polite" testID="sick-done">
            {t('absences:reportSick.done')}
          </Text>
          <Button label={t('common:close')} onPress={close} testID="sick-close" />
        </>
      ) : (
        <>
          <Text style={text.body}>{t('absences:reportSick.confirm')}</Text>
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
            testID="sick-from"
          />
          <DateField
            label={t('absences:dialog.to')}
            value={to}
            today={today}
            onChange={setTo}
            testID="sick-to"
          />
          <TextField
            label={t('absences:dialog.note')}
            value={note}
            onChangeText={setNote}
            maxLength={500}
            multiline
            testID="sick-note"
          />
          <ErrorText
            message={
              problem === null
                ? report.error
                  ? errorMessage(t, report.error)
                  : null
                : t(`app:vacation.sick.${problem}`)
            }
            testID="sick-error"
          />
          <Button
            label={t('absences:reportSick.action')}
            loading={report.isPending}
            disabled={problem !== null}
            onPress={() => {
              const trimmed = note.trim();
              report.mutate(
                { storeId, type: 'sick', from, to, note: trimmed === '' ? null : trimmed },
                {
                  onSuccess: () => {
                    setNote('');
                    setDone(true);
                  },
                },
              );
            }}
            testID="sick-submit"
          />
          <Button label={t('common:cancel')} variant="secondary" onPress={close} />
        </>
      )}
    </Sheet>
  );
}
