import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { withAlpha } from '@/lib/with-alpha';
import { page } from '@/theme';

/** Reaches this far above the screen, so the iOS bounce never shows the glow's top edge. */
const OVERSCROLL = 400;

/**
 * A brand-tinted glow behind a screen's header that scrolls with the content. It is solid
 * down to `height - fade` and fades out over the last `fade` points.
 */
export function ScrollGradient({
  scrollY,
  height,
  fade,
}: {
  scrollY: Readonly<SharedValue<number>>;
  height: number;
  fade: number;
}) {
  const follow = useAnimatedStyle(() => ({ transform: [{ translateY: -scrollY.value }] }));
  if (height <= 0) return null;
  const total = height + OVERSCROLL;
  return (
    <Animated.View pointerEvents="none" style={[styles.glow, { height: total }, follow]}>
      <LinearGradient
        colors={[page.glow, page.glow, withAlpha(page.glow, 0)]}
        locations={[0, (OVERSCROLL + Math.max(0, height - fade)) / total, 1]}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  glow: { position: 'absolute', top: -OVERSCROLL, left: 0, right: 0 },
});
