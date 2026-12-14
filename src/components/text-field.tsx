import type { Ref } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
} from 'react-native';
import { ErrorText } from '@/components/error-text';
import { colors, minTouchSize, radius, space, text } from '@/theme';

interface TextFieldProps extends Omit<TextInputProps, 'style' | 'accessibilityLabel'> {
  label: string;
  error?: string | null | undefined;
  ref?: Ref<TextInputInstance>;
}

/**
 * Labelled text input. The visible label is hidden from screen readers because the input already
 * carries it as its accessibility label; errors are announced by `ErrorText` alone.
 */
export function TextField({ label, error, testID, ref, ...input }: TextFieldProps) {
  return (
    <View style={styles.field}>
      <Text style={text.label} accessible={false} importantForAccessibility="no">
        {label}
      </Text>
      <TextInput
        {...input}
        ref={ref}
        testID={testID}
        accessibilityLabel={label}
        placeholderTextColor={colors.textMuted}
        style={[styles.input, error ? styles.invalid : null]}
      />
      <ErrorText message={error} {...(testID === undefined ? {} : { testID: `${testID}-error` })} />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: space[1] },
  input: {
    minHeight: minTouchSize,
    borderWidth: 1,
    // borderStrong meets the 3:1 non-text contrast of WCAG 1.4.11; the light border does not.
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    paddingHorizontal: space[3],
    color: colors.text,
    backgroundColor: colors.bg,
    fontSize: 16,
  },
  invalid: { borderColor: colors.danger },
});
