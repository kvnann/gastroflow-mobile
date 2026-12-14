import { useEffect } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

/**
 * Announces a message to screen readers when it changes. iOS ignores live regions, so it needs
 * this explicit announcement; Android announces through `accessibilityLiveRegion` on the element.
 */
export function useAnnounce(message: string | null | undefined): void {
  useEffect(() => {
    if (message && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
  }, [message]);
}
