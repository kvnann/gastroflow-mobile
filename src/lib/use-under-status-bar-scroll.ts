import { Platform, type ScrollViewInstance } from 'react-native';
import {
  useAnimatedRef,
  useDerivedValue,
  useScrollOffset,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const IOS = Platform.OS === 'ios';

/**
 * Lets a scroll view's content start under the status bar and reports how far it has
 * scrolled, `0` at rest on both platforms. iOS insets the content, Android pads it.
 */
export function useUnderStatusBarScroll() {
  const { top } = useSafeAreaInsets();
  const scrollRef = useAnimatedRef<ScrollViewInstance>();
  const resting = useSharedValue(IOS ? -top : 0);
  // Reanimated's scroll offset, because Animated.event flickered on this screen.
  const offset = useScrollOffset(scrollRef, resting);
  const scrollY = useDerivedValue(() => offset.value + (IOS ? top : 0));
  return {
    scrollRef,
    scrollY,
    /** Add to the content's top padding. */
    contentTop: IOS ? 0 : top,
    /** Add to `onLayout` y values to get positions on screen. */
    layoutTop: IOS ? top : 0,
    scrollProps: IOS
      ? {
          contentInset: { top },
          contentOffset: { x: 0, y: -top },
          scrollIndicatorInsets: { top },
        }
      : {},
  };
}
