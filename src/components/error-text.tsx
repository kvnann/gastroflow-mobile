import { useEffect } from 'react';
import { AccessibilityInfo, Platform, Text } from 'react-native';
import { text } from '@/theme';

/**
 * Error message announced to screen readers when it appears, through the Android live region or,
 * on iOS where live regions are ignored, an explicit announcement; renders nothing without a message.
 */
export function ErrorText({
  message,
  testID,
}: {
  message: string | null | undefined;
  testID?: string;
}) {
  useEffect(() => {
    if (message && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
  }, [message]);
  if (!message) return null;
  return (
    <Text style={text.error} accessibilityLiveRegion="polite" testID={testID}>
      {message}
    </Text>
  );
}
