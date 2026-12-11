import { Text } from 'react-native';
import { text } from '@/theme';

/** Error message announced to screen readers when it appears; renders nothing without a message. */
export function ErrorText({
  message,
  testID,
}: {
  message: string | null | undefined;
  testID?: string;
}) {
  if (!message) return null;
  return (
    <Text
      style={text.error}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      testID={testID}
    >
      {message}
    </Text>
  );
}
