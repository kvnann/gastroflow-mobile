import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/button';
import { DatePickerSheet } from '@/components/date-picker-sheet';
import { useLocale } from '@/lib/use-locale';
import { space, text } from '@/theme';

/** A labelled date button that opens the month grid; `today` is the store's own day. */
export function DateField({
  label,
  value,
  today,
  onChange,
  testID,
}: {
  label: string;
  value: string;
  today: string;
  onChange: (date: string) => void;
  testID: string;
}) {
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={text.label}>{label}</Text>
      <Button
        label={new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(
          Date.parse(`${value}T00:00:00Z`),
        )}
        variant="secondary"
        onPress={() => {
          setOpen(true);
        }}
        testID={testID}
      />
      <DatePickerSheet
        visible={open}
        title={label}
        value={value}
        today={today}
        onSelect={(date) => {
          onChange(date);
          setOpen(false);
        }}
        onClose={() => {
          setOpen(false);
        }}
        testID={`${testID}-picker`}
      />
    </View>
  );
}

const styles = StyleSheet.create({ field: { gap: space[1] } });
