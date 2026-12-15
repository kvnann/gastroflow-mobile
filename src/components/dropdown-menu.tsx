import { Ionicons } from '@expo/vector-icons';
import { useRef, useState, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, font, minTouchSize, radius, shadow, space, text } from '@/theme';

export interface Anchor {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface MenuItem {
  key: string;
  label: string;
  onPress: () => void;
  selected?: boolean;
  testID?: string;
}

export interface MenuSection {
  key: string;
  title?: string;
  items: readonly MenuItem[];
}

const WIDTH = 260;
const GAP = 6;
/** Below this much room under the trigger, the menu opens upwards. */
const MIN_ROOM = 240;

/** A trigger's on-screen frame, measured when its menu opens. */
export function useMenuAnchor() {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  return {
    ref,
    anchor,
    open: () => {
      ref.current?.measureInWindow((x, y, width, height) => {
        setAnchor({ x, y, width, height });
      });
    },
    openAt: setAnchor,
    close: () => {
      setAnchor(null);
    },
  };
}

/**
 * The app's one popup menu: a card dropping from its trigger (or rising above it near the
 * bottom of the screen), with optional section titles and a check mark on the current item.
 */
export function DropdownMenu({
  anchor,
  title,
  sections,
  onClose,
  testID,
}: {
  anchor: Anchor | null;
  title?: string;
  sections: readonly MenuSection[];
  onClose: () => void;
  testID?: string;
}) {
  const { t } = useTranslation(['common']);
  const screen = useWindowDimensions();
  const insets = useSafeAreaInsets();
  if (anchor === null) return null;
  const width = Math.min(Math.max(WIDTH, anchor.width), screen.width - space[4] * 2);
  const left = Math.min(Math.max(anchor.x, space[4]), screen.width - width - space[4]);
  const below = screen.height - (anchor.y + anchor.height + GAP) - insets.bottom - space[4];
  const above = anchor.y - GAP - insets.top - space[4];
  const down = below >= MIN_ROOM || below >= above;
  const place = down
    ? { top: anchor.y + anchor.height + GAP, maxHeight: below }
    : { bottom: screen.height - anchor.y + GAP, maxHeight: above };

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={t('common:close')}
        testID={testID === undefined ? undefined : `${testID}-backdrop`}
      />
      <View style={[styles.card, { left, width }, place]} testID={testID}>
        <ScrollView contentContainerStyle={styles.list} bounces={false}>
          {title === undefined ? null : (
            <Text style={[text.muted, styles.title]} numberOfLines={2}>
              {title}
            </Text>
          )}
          {sections.map((section) => (
            <View key={section.key}>
              {section.title === undefined ? null : (
                <Text style={styles.section} accessibilityRole="header">
                  {section.title}
                </Text>
              )}
              {section.items.map((item) => (
                <Pressable
                  key={item.key}
                  accessibilityRole="menuitem"
                  accessibilityState={{ selected: item.selected === true }}
                  onPress={item.onPress}
                  style={({ pressed }) => [styles.item, pressed && styles.pressed]}
                  testID={item.testID}
                >
                  <Text style={styles.label} numberOfLines={1}>
                    {item.label}
                  </Text>
                  {item.selected === true ? (
                    <Ionicons name="checkmark" size={18} color={colors.primary} />
                  ) : null}
                </Pressable>
              ))}
            </View>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    backgroundColor: colors.bg,
    borderRadius: radius.lg,
    boxShadow: shadow.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  list: { paddingVertical: space[2] },
  title: { paddingHorizontal: space[4], paddingBottom: space[2] },
  section: {
    paddingHorizontal: space[4],
    paddingTop: space[2],
    color: colors.textMuted,
    fontSize: font.size.xs,
    fontWeight: '600',
  },
  item: {
    minHeight: minTouchSize - 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[3],
    paddingHorizontal: space[4],
  },
  pressed: { backgroundColor: colors.surface },
  label: { flexShrink: 1, color: colors.text, fontSize: font.size.md },
});
