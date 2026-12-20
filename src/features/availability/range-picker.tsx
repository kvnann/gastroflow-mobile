import { minutesOfDay, timeOfMinutes } from '@kvnann/gastroflow-domain';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/button';
import { Sheet } from '@/components/sheet';
import { colors, font, minTouchSize, radius, space, text } from '@/theme';

/** Minutes between two selectable times. */
export const TIME_STEP = 15;
const MINUTES_PER_DAY = 24 * 60;

/** The time `delta` steps from `time`, wrapping around midnight. */
export function stepTime(time: string, delta: number): string {
  const minutes = minutesOfDay(time) + delta * TIME_STEP;
  return timeOfMinutes(((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY);
}

function Stepper({
  label,
  value,
  onChange,
  testID,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  testID: string;
}) {
  const { t } = useTranslation(['app']);
  return (
    <View style={styles.stepper}>
      <Text style={[text.label, styles.stepperLabel]}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('app:availability.earlier', { label })}
        onPress={() => {
          onChange(stepTime(value, -1));
        }}
        style={styles.step}
        testID={`${testID}-earlier`}
      >
        <Text style={styles.stepText}>−</Text>
      </Pressable>
      <Text style={styles.time} accessibilityLabel={`${label} ${value}`} testID={`${testID}-value`}>
        {value}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('app:availability.later', { label })}
        onPress={() => {
          onChange(stepTime(value, 1));
        }}
        style={styles.step}
        testID={`${testID}-later`}
      >
        <Text style={styles.stepText}>+</Text>
      </Pressable>
    </View>
  );
}

/** A bottom sheet to choose one time range in 15-minute steps; the end may lie on the next day. */
export function RangePicker({
  visible,
  error,
  onAdd,
  onClose,
}: {
  visible: boolean;
  error: string | null;
  onAdd: (range: { startTime: string; endTime: string }) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation(['availability', 'common']);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('17:00');
  const [shown, setShown] = useState(visible);
  // Each opening starts from the default range, not from what the last one left behind.
  if (visible !== shown) {
    setShown(visible);
    if (visible) {
      setStartTime('09:00');
      setEndTime('17:00');
    }
  }
  return (
    <Sheet
      visible={visible}
      title={t('availability:form.addRange')}
      onClose={onClose}
      testID="range-picker"
    >
      <Stepper
        label={t('availability:form.from')}
        value={startTime}
        onChange={setStartTime}
        testID="range-start"
      />
      <Stepper
        label={t('availability:form.to')}
        value={endTime}
        onChange={setEndTime}
        testID="range-end"
      />
      {error ? (
        <Text style={text.error} accessibilityLiveRegion="polite" testID="range-error">
          {error}
        </Text>
      ) : null}
      <Button
        label={t('availability:form.addRange')}
        onPress={() => {
          onAdd({ startTime, endTime });
        }}
        testID="range-add"
      />
      <Button label={t('common:cancel')} variant="secondary" onPress={onClose} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  stepperLabel: { flex: 1 },
  step: {
    width: minTouchSize,
    height: minTouchSize,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  stepText: { color: colors.text, fontSize: font.size.xl },
  time: {
    minWidth: 64,
    textAlign: 'center',
    color: colors.text,
    fontSize: font.size.lg,
    fontWeight: '600',
  },
});
