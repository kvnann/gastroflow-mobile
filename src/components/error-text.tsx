import { useEffect } from 'react';
import { AccessibilityInfo, Platform, Text } from 'react-native';
import { text } from '@/theme';

/** Error message announced to screen readers when it appears; renders nothing without a message. */
export function ErrorText({
  message,
  testID,
}: {
  message: string | null | undefined;
  testID?: string;
}) {
  useEffect(() => {
    // iOS ignores live regions, so VoiceOver needs an explicit announcement.
    if (message && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
  }, [message]);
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
