import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { colors } from '@/theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const SIZE = 44;
const STROKE = 3;
const R = (SIZE - STROKE) / 2;
const PERIMETER = 2 * Math.PI * R;
/** Space kept between the circle and the edge of the first or last day while pulling. */
const GAP = 10;

/**
 * The arrow box shown when the week is pulled past its first or last day. Its border fills
 * like a loading bar with `pull` (signed: negative towards the previous week); full means
 * releasing changes the week.
 */
export function WeekPullIndicator({
  pull,
  side,
  distance,
}: {
  pull: Readonly<SharedValue<number>>;
  side: -1 | 1;
  /** Overscroll, in points, that counts as a full pull. */
  distance: number;
}) {
  // The circle trails the bouncing week inside the gap the overscroll opens, so it never
  // covers the first or last day.
  const shown = useAnimatedStyle(() => {
    const progress = Math.min(Math.max(pull.value * side, 0), 1);
    return {
      opacity: Math.min(progress * 3, 1),
      transform: [{ translateX: side * (SIZE + GAP - distance * progress) }],
    };
  });
  const full = useAnimatedStyle(() => ({ opacity: pull.value * side >= 1 ? 1 : 0 }));
  const border = useAnimatedProps(() => ({
    strokeDashoffset: PERIMETER * (1 - Math.min(Math.max(pull.value * side, 0), 1)),
  }));
  const icon = side > 0 ? 'chevron-forward' : 'chevron-back';

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.box, side > 0 ? styles.right : styles.left, shown]}
    >
      <Animated.View style={[styles.fill, full]} />
      <Svg width={SIZE} height={SIZE} style={[StyleSheet.absoluteFill, styles.fromTop]}>
        <Circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={R}
          fill="none"
          stroke={colors.border}
          strokeWidth={STROKE}
        />
        <AnimatedCircle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={R}
          fill="none"
          stroke={colors.primary}
          strokeWidth={STROKE}
          strokeDasharray={[PERIMETER, PERIMETER]}
          strokeLinecap="round"
          animatedProps={border}
        />
      </Svg>
      <View style={styles.icon}>
        <Ionicons name={icon} size={22} color={colors.text} />
        <Animated.View style={[StyleSheet.absoluteFill, styles.icon, full]}>
          <Ionicons name={icon} size={22} color={colors.ownShiftText} />
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  box: {
    position: 'absolute',
    top: '35%',
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  right: { right: 0 },
  left: { left: 0 },
  // SVG strokes start at three o'clock; turning the circle makes the bar fill from the top.
  fromTop: { transform: [{ rotate: '-90deg' }] },
  fill: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: SIZE / 2,
    backgroundColor: colors.primary,
  },
  icon: { alignItems: 'center', justifyContent: 'center' },
});
