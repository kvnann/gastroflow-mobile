import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { DropdownMenu, useMenuAnchor } from '@/components/dropdown-menu';
import { colors, font, minTouchSize, page, space } from '@/theme';
import { useAppContext } from './context-provider';

/**
 * The current store's name with a down arrow, opening a menu of every business's active
 * stores. `light` is for the navy header of the Overview.
 */
export function StoreDropdown({
  tone = 'dark',
  style,
  testID,
}: {
  tone?: 'dark' | 'light';
  style?: StyleProp<ViewStyle>;
  testID: string;
}) {
  const { t } = useTranslation(['stores']);
  const { memberships, membership, storeId, select } = useAppContext();
  const { ref, anchor, open, close } = useMenuAnchor();
  const store = membership?.stores.find((candidate) => candidate.id === storeId);
  if (store === undefined || !membership) return null;
  const color = tone === 'light' ? page.onGlow : colors.text;
  const several = memberships.length > 1;
  const sections = memberships.flatMap((entry) => {
    const stores = entry.stores.filter((candidate) => candidate.status === 'active');
    if (stores.length === 0) return [];
    return [
      {
        key: entry.business.id,
        ...(several ? { title: entry.business.displayName } : {}),
        items: stores.map((candidate) => ({
          key: candidate.id,
          label: candidate.name,
          selected: entry.business.id === membership.business.id && candidate.id === storeId,
          onPress: () => {
            close();
            void select(entry.business.id, candidate.id);
          },
          testID: `context-store-${candidate.id}`,
        })),
      },
    ];
  });

  return (
    <>
      <Pressable
        ref={ref}
        accessibilityRole="button"
        accessibilityLabel={`${membership.business.displayName}, ${store.name}. ${t('stores:switcher.label')}`}
        onPress={open}
        style={[styles.row, style]}
        testID={testID}
      >
        <Text style={[styles.name, { color }]} numberOfLines={1} testID={`${testID}-name`}>
          {store.name}
        </Text>
        <Ionicons name="chevron-down" size={20} color={color} />
      </Pressable>
      <DropdownMenu anchor={anchor} sections={sections} onClose={close} testID="context-sheet" />
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1],
    minHeight: minTouchSize,
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  name: { flexShrink: 1, fontSize: font.size.xl, fontWeight: '600' },
});
