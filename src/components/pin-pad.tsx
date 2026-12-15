import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAnnounce } from './use-announce';
import { colors, minTouchSize, radius, space, text } from '@/theme';

interface PinPadProps {
  /** Digits typed so far; only their count is shown. */
  length: number;
  total: number;
  disabled?: boolean;
  onDigit: (digit: string) => void;
  onDelete: () => void;
}

const rows = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
] as const;

/** Numeric keypad with masked entry: the digits are never rendered or announced, only their count. */
export function PinPad({ length, total, disabled = false, onDigit, onDelete }: PinPadProps) {
  const { t } = useTranslation(['account', 'app']);
  const progress = t('app:pin.progress', { count: length, total });
  // An empty pad is silent: after the last digit the step prompt is announced instead.
  useAnnounce(length > 0 ? progress : null);
  return (
    <View style={styles.pad}>
      <View
        style={styles.dots}
        accessible
        accessibilityLabel={progress}
        accessibilityLiveRegion="polite"
        testID="pin-dots"
      >
        {Array.from({ length: total }, (_, index) => (
          <View key={index} style={[styles.dot, index < length && styles.dotFilled]} />
        ))}
      </View>
      {rows.map((row) => (
        <View key={row.join('')} style={styles.row}>
          {row.map((digit) => (
            <Key
              key={digit}
              label={digit}
              disabled={disabled}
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
          disabled={disabled}
          onPress={() => {
            onDigit('0');
          }}
        />
        <Key
          label="⌫"
          accessibilityLabel={t('account:pin.deleteDigit')}
          testID="pin-delete"
          disabled={disabled || length === 0}
          onPress={onDelete}
        />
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
      testID={testID ?? `pin-key-${label}`}
      style={({ pressed }) => [
        styles.key,
        styles.keyFace,
        disabled && styles.off,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[text.title, styles.keyText]}>{label}</Text>
    </Pressable>
  );
}

const KEY_SIZE = Math.max(minTouchSize, 64);

const styles = StyleSheet.create({
  pad: { alignItems: 'center', gap: space[3] },
  dots: { flexDirection: 'row', gap: space[3], paddingVertical: space[3] },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.borderStrong,
  },
  dotFilled: { backgroundColor: colors.primary, borderColor: colors.primary },
  row: { flexDirection: 'row', gap: space[3] },
  key: { width: KEY_SIZE + 16, height: KEY_SIZE },
  keyFace: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.button,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.bg,
  },
  keyText: { textAlign: 'center' },
  off: { opacity: 0.4 },
  pressed: { opacity: 0.7 },
});
