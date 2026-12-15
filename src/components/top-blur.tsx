import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Platform, StyleSheet } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReduceTransparency } from '@/lib/use-reduce-transparency';
import { withAlpha } from '@/lib/with-alpha';
import { page } from '@/theme';

/** Soft edge below the status bar; the frost also fades in over this much scrolling. */
const EDGE = 40;
// Twelve faint blurs of growing height add up to a frost that thins out towards the bottom
// instead of ending in a hard line.
const STEPS = Array.from({ length: 12 }, (_, i) => Math.round((EDGE * i) / 11));

/** How much of the header glow lies behind screen position `y` at this scroll offset. */
function glowAt(y: number, scroll: number, end: number, fade: number): number {
  'worklet';
  if (end <= 0) return 0;
  const p = y + scroll;
  const f = Math.min(fade, end);
  if (p <= end - f) return 1;
  if (p >= end) return 0;
  return (end - p) / f;
}

/** Frosts the area under the status bar once content scrolls behind it. */
export function TopBlur({
  scrollY,
  glow,
}: {
  scrollY: Readonly<SharedValue<number>>;
  glow?: { height: number; fade: number };
}) {
  const { top } = useSafeAreaInsets();
  const reduced = useReduceTransparency();
  const frosted = Platform.OS === 'ios' && !reduced;
  const height = top + EDGE;
  const solid = top / height;
  const alpha = frosted ? 0.35 : 0.92;
  const veil = (color: string) =>
    [withAlpha(color, alpha), withAlpha(color, alpha), withAlpha(color, 0)] as const;
  const glowHeight = glow?.height ?? 0;
  const glowFade = glow?.fade ?? 0;

  const shown = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, EDGE], [0, 1], Extrapolation.CLAMP),
  }));
  // While the header glow is still behind the bar, its tint blends in instead of cutting through.
  const tinted = useAnimatedStyle(() => ({
    opacity: glowAt(top, scrollY.value, glowHeight, glowFade),
  }));

  return (
    <Animated.View pointerEvents="none" style={[styles.bar, { height }, shown]}>
      {frosted
        ? STEPS.map((extra) => (
            <BlurView
              key={extra}
              intensity={3}
              tint="light"
              style={[styles.bar, { height: top + extra }]}
            />
          ))
        : null}
      <LinearGradient
        colors={veil(page.base)}
        locations={[0, solid, 1]}
        style={StyleSheet.absoluteFill}
      />
      <Animated.View style={[StyleSheet.absoluteFill, tinted]}>
        <LinearGradient
          colors={veil(page.glow)}
          locations={[0, solid, 1]}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10 },
});
