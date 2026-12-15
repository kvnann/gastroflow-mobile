import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, font, minTouchSize, radius, shadow, space, text } from '@/theme';

/**
 * One rounded card holding a list without dividers, with an optional centred "See all" link
 * at the bottom.
 */
export function GroupedList({
  children,
  seeAll,
  testID,
}: {
  children: ReactNode;
  seeAll?: { label: string; onPress: () => void; testID?: string };
  testID?: string;
}) {
  return (
    <View style={styles.card} testID={testID}>
      {children}
      {seeAll ? (
        <Pressable
          accessibilityRole="link"
          onPress={seeAll.onPress}
          style={styles.seeAll}
          testID={seeAll.testID}
        >
          <Text style={styles.seeAllText}>{seeAll.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** A row of `GroupedList`: a round icon, a title and a muted subtitle. */
export function GroupedListItem({
  icon,
  title,
  subtitle,
  onPress,
  testID,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  subtitle: string;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${subtitle}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      testID={testID}
    >
      <View style={styles.icon}>
        <Ionicons name={icon} size={20} color={colors.ownShiftText} />
      </View>
      <View style={styles.lines}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Text style={text.muted} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
    </Pressable>
  );
}

const ICON = 44;

const styles = StyleSheet.create({
  card: {
    gap: space[2],
    padding: space[4],
    borderRadius: radius.card,
    backgroundColor: colors.bg,
    boxShadow: shadow.md,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: minTouchSize },
  pressed: { opacity: 0.6 },
  icon: {
    width: ICON,
    height: ICON,
    borderRadius: ICON / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.ownShift,
  },
  lines: { flex: 1, gap: 2 },
  title: { color: colors.text, fontSize: font.size.md, fontWeight: '600' },
  seeAll: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: minTouchSize,
    marginTop: space[2],
  },
  seeAllText: { color: colors.text, fontSize: font.size.md, fontWeight: '500' },
});
