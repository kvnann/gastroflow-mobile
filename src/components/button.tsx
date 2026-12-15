import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { colors, minTouchSize, radius, space, text } from '@/theme';

type Variant = 'primary' | 'secondary' | 'link';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  loading?: boolean;
  selected?: boolean;
  testID?: string;
}

/** Touchable with a label that doubles as its accessibility label. */
export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  selected,
  testID,
}: ButtonProps) {
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{
        disabled: inactive,
        busy: loading,
        ...(selected === undefined ? {} : { selected }),
      }}
      disabled={inactive}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.base,
        variant === 'primary' && styles.primary,
        variant === 'secondary' && styles.secondary,
        selected === true && styles.selected,
        inactive && styles.inactive,
        pressed && styles.pressed,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'primary' ? colors.primaryText : colors.primary} />
      ) : (
        <Text
          style={[
            text.body,
            styles.label,
            variant === 'primary' ? { color: colors.primaryText } : { color: colors.primary },
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: minTouchSize,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.button,
    paddingHorizontal: space[4],
  },
  primary: { backgroundColor: colors.primary },
  secondary: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg },
  selected: { borderColor: colors.primary, borderWidth: 2 },
  inactive: { opacity: 0.5 },
  pressed: { opacity: 0.8 },
  label: { fontWeight: '600' },
});
