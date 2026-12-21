import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { useAnnounce } from '@/components/use-announce';
import { colors, font, radius, space, text } from '@/theme';
import { PIN_DIGITS } from './kiosk-constants';
import { CLOCK_CODE_MIN_DIGITS, type KioskFlowState } from './kiosk-flow';

const rows = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
] as const;

interface KeypadProps {
  flow: Extract<KioskFlowState, { step: 'keypad' | 'verifying' }>;
  /** Why the last entry failed; shown above the entry, cleared by the next digit. */
  notice: string | null;
  onDigit: (digit: string) => void;
  onDelete: () => void;
  onNext: () => void;
  onBack: () => void;
}

/** Big touch keys: clock code first (shown), then the PIN (only dots, never the digits). */
export function Keypad({ flow, notice, onDigit, onDelete, onNext, onBack }: KeypadProps) {
  const { t } = useTranslation(['kiosk', 'app', 'common']);
  const verifying = flow.step === 'verifying';
  const pinStep = verifying || flow.field === 'pin';
  const pinLength = flow.pin.length;
  const progress = t('app:pin.progress', { count: pinLength, total: PIN_DIGITS });
  useAnnounce(pinStep && pinLength > 0 ? progress : null);

  return (
    <View style={styles.pad}>
      <ErrorText message={notice} testID="kiosk-notice" />
      <Text style={text.label}>
        {pinStep ? t('kiosk:keypad.pin') : t('kiosk:keypad.clockCode')}
      </Text>
      {pinStep ? (
        <View
          style={styles.display}
          accessible
          accessibilityLabel={progress}
          accessibilityLiveRegion="polite"
          testID="kiosk-pin-dots"
        >
          {Array.from({ length: PIN_DIGITS }, (_, index) => (
            <View key={index} style={[styles.dot, index < pinLength && styles.dotFilled]} />
          ))}
        </View>
      ) : (
        <View
          style={styles.display}
          accessible
          accessibilityLabel={flow.clockCode}
          testID="kiosk-code"
        >
          <Text style={styles.code}>{flow.clockCode === '' ? ' ' : flow.clockCode}</Text>
        </View>
      )}
      {rows.map((row) => (
        <View key={row.join('')} style={styles.row}>
          {row.map((digit) => (
            <Key
              key={digit}
              label={digit}
              disabled={verifying}
              onPress={() => {
                onDigit(digit);
              }}
            />
          ))}
        </View>
      ))}
      <View style={styles.row}>
        <View style={styles.key} />
        <Key
          label="0"
          disabled={verifying}
          onPress={() => {
            onDigit('0');
          }}
        />
        <Key
          label="⌫"
          accessibilityLabel={t('kiosk:keypad.delete')}
          testID="kiosk-key-delete"
          disabled={verifying}
          onPress={onDelete}
        />
      </View>
      <View style={styles.actions}>
        {pinStep ? (
          <Button
            label={t('kiosk:keypad.back')}
            variant="secondary"
            disabled={verifying}
            onPress={onBack}
            testID="kiosk-back"
          />
        ) : (
          <Button
            label={t('kiosk:keypad.confirm')}
            disabled={flow.clockCode.length < CLOCK_CODE_MIN_DIGITS}
            onPress={onNext}
            testID="kiosk-next"
          />
        )}
      </View>
    </View>
  );
}

function Key({
  label,
  accessibilityLabel,
  testID,
  disabled,
  onPress,
}: {
  label: string;
  accessibilityLabel?: string;
  testID?: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID ?? `kiosk-key-${label}`}
      style={({ pressed }) => [
        styles.key,
        styles.face,
        disabled && styles.off,
        pressed && styles.pressed,
      ]}
    >
      <Text style={styles.keyText}>{label}</Text>
    </Pressable>
  );
}

const KEY_HEIGHT = 88;

const styles = StyleSheet.create({
  pad: { alignItems: 'center', gap: space[3], padding: space[4] },
  display: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[3],
  },
  code: { color: colors.text, fontSize: font.size.xl * 1.6, fontWeight: '600', letterSpacing: 4 },
  dot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.borderStrong,
  },
  dotFilled: { backgroundColor: colors.primary, borderColor: colors.primary },
  row: { flexDirection: 'row', gap: space[3] },
  key: { width: 112, height: KEY_HEIGHT },
  face: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.button,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.bg,
  },
  keyText: { color: colors.text, fontSize: font.size.xl * 1.4, fontWeight: '600' },
  off: { opacity: 0.4 },
  pressed: { opacity: 0.7 },
  actions: { alignSelf: 'stretch', minWidth: 240 },
});
