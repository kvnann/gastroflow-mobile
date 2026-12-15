import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReduceTransparency } from '@/lib/use-reduce-transparency';
import { colors, material } from '@/theme';

type IconName = keyof typeof Ionicons.glyphMap;

export interface TabItem {
  name: string;
  title: string;
  icon: IconName;
  iconActive: IconName;
}

export const TAB_BAR_HEIGHT = 64;
/** Bottom padding a tab screen's scroll content needs so its last row clears the bar. */
export const TAB_BAR_CLEARANCE = 124;
const INSET = 4;
const LIQUID_GLASS = Platform.OS === 'ios' && isLiquidGlassAvailable();

interface Props {
  tabs: readonly TabItem[];
  state: { index: number; routes: readonly { key: string; name: string }[] };
  navigateToTab: (routeKey: string) => void;
}

/** Icon-only tab bar that floats above the screens, with a highlight that springs to the active tab. */
export function FloatingTabBar({ tabs, state, navigateToTab }: Props) {
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const solid = useReduceTransparency();
  const glass = !solid && LIQUID_GLASS;
  const count = state.routes.length;
  const width = Math.min(count * 88 + 8, screenWidth - 32);
  const bottom = Math.max(Math.round((Math.max(insets.bottom, 8) + 12) / 2), 10);

  const offset = useSharedValue(state.index);
  useEffect(() => {
    offset.value = withSpring(state.index, { dampingRatio: 1, duration: 350 });
  }, [state.index, offset]);
  const slide = useAnimatedStyle(() => ({ left: `${String((offset.value * 100) / count)}%` }));

  const items = (
    <>
      <Animated.View style={[styles.slot, { width: `${String(100 / count)}%` }, slide]}>
        <View style={[styles.indicator, glass && styles.indicatorGlass]} />
      </Animated.View>
      {state.routes.map((route, i) => {
        const tab = tabs.find((candidate) => candidate.name === route.name);
        if (tab === undefined) return null;
        const active = state.index === i;
        return (
          <Pressable
            key={route.key}
            style={styles.item}
            onPress={() => {
              if (!active) void Haptics.selectionAsync();
              navigateToTab(route.key);
            }}
            accessibilityRole="tab"
            accessibilityLabel={tab.title}
            accessibilityState={{ selected: active }}
            testID={`tab-${tab.name}`}
          >
            <Ionicons
              name={active ? tab.iconActive : tab.icon}
              size={22}
              color={active ? colors.primary : colors.textMuted}
            />
          </Pressable>
        );
      })}
    </>
  );

  const frame = [styles.frame, { bottom, width }];

  if (glass) {
    return (
      <View style={[frame, styles.glassShadow]}>
        <GlassView
          glassEffectStyle="regular"
          colorScheme="light"
          style={[styles.bar, styles.glass]}
        >
          {items}
        </GlassView>
      </View>
    );
  }

  if (solid) {
    return (
      <View style={[frame, Platform.OS === 'ios' && styles.shadow]}>
        <View style={[styles.bar, styles.solid]}>{items}</View>
      </View>
    );
  }

  return (
    <View style={[frame, Platform.OS === 'ios' && styles.shadow]}>
      <BlurView intensity={40} tint="light" style={[styles.bar, styles.blur]}>
        {items}
      </BlurView>
    </View>
  );
}

const styles = StyleSheet.create({
  // Absolute, because React Navigation lays a custom tab bar out as a flex sibling of the
  // screens; in the flow it would reserve its own strip at the bottom.
  frame: { position: 'absolute', alignSelf: 'center', height: TAB_BAR_HEIGHT, borderRadius: 999 },
  // boxShadow, because the legacy shadow props on a view without a solid background make
  // iOS warn that it cannot calculate the shadow efficiently.
  glassShadow: { boxShadow: `0 4px 24px ${material.shadow}` },
  shadow: { boxShadow: `0 8px 40px ${material.shadow}` },
  bar: {
    flex: 1,
    flexDirection: 'row',
    borderRadius: 999,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
  },
  glass: { overflow: 'visible', borderWidth: 0 },
  solid: { backgroundColor: material.solid, borderColor: material.border },
  blur: {
    backgroundColor: material.fill,
    borderColor: material.border,
    borderTopColor: material.edge,
  },
  slot: { position: 'absolute', top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  indicator: {
    alignSelf: 'stretch',
    height: TAB_BAR_HEIGHT - INSET * 2,
    marginHorizontal: INSET,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    backgroundColor: material.highlight,
    borderColor: material.border,
  },
  indicatorGlass: { borderWidth: 0 },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
