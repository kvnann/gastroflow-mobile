import type { Membership } from '@kvnann/gastroflow-contracts';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/button';
import { colors, radius, space, text } from '@/theme';

interface ContextSheetProps {
  visible: boolean;
  memberships: readonly Membership[];
  businessId: string | null;
  storeId: string | null;
  onSelect: (businessId: string, storeId: string) => void;
  onClose: () => void;
}

/** Bottom sheet listing every business and its active stores; picking one selects it and closes the sheet. */
export function ContextSheet({
  visible,
  memberships,
  businessId,
  storeId,
  onSelect,
  onClose,
}: ContextSheetProps) {
  const { t } = useTranslation(['stores', 'common']);
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={t('common:close')}
        testID="context-sheet-backdrop"
      />
      <SafeAreaView style={styles.sheet} edges={['bottom', 'left', 'right']} testID="context-sheet">
        <Text style={[text.title, styles.title]} accessibilityRole="header">
          {t('stores:switcher.label')}
        </Text>
        <ScrollView contentContainerStyle={styles.list}>
          {memberships.map((membership) => {
            const stores = membership.stores.filter((store) => store.status === 'active');
            if (stores.length === 0) return null;
            return (
              <View key={membership.business.id} style={styles.group}>
                <Text style={text.label} accessibilityRole="header">
                  {membership.business.displayName}
                </Text>
                {stores.map((store) => (
                  <Button
                    key={store.id}
                    label={store.name}
                    variant="secondary"
                    selected={membership.business.id === businessId && store.id === storeId}
                    onPress={() => {
                      onSelect(membership.business.id, store.id);
                    }}
                    testID={`context-store-${store.id}`}
                  />
                ))}
              </View>
            );
          })}
        </ScrollView>
        <Button
          label={t('common:close')}
          variant="link"
          onPress={onClose}
          testID="context-sheet-close"
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: `${colors.text}66` },
  sheet: {
    maxHeight: '70%',
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: space[4],
    gap: space[3],
  },
  title: { paddingHorizontal: space[1] },
  list: { gap: space[4] },
  group: { gap: space[2] },
});
