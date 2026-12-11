import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { ErrorText } from '@/components/error-text';
import { colors, minTouchSize, radius, space, text } from '@/theme';

interface TextFieldProps extends Omit<TextInputProps, 'style' | 'accessibilityLabel'> {
  label: string;
  error?: string | null | undefined;
}

/** Labelled text input; the label is also the accessibility label so screen readers announce it. */
export function TextField({ label, error, testID, ...input }: TextFieldProps) {
  return (
    <View style={styles.field}>
      <Text style={text.label}>{label}</Text>
      <TextInput
        {...input}
        testID={testID}
        accessibilityLabel={label}
        {...(error ? { accessibilityHint: error } : {})}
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
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space[3],
    color: colors.text,
    backgroundColor: colors.bg,
    fontSize: 16,
  },
  invalid: { borderColor: colors.danger },
});
