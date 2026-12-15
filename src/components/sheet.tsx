import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { withAlpha } from '@/lib/with-alpha';
import { colors, radius, space, text } from '@/theme';

/** The app's one bottom sheet for short forms and confirmations: title, then the content. */
export function Sheet({
  visible,
  title,
  onClose,
  children,
  testID,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  testID?: string;
}) {
  const { t } = useTranslation(['common']);
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={t('common:close')}
      />
      <SafeAreaView style={styles.sheet} edges={['bottom', 'left', 'right']} testID={testID}>
        <View style={styles.grabber} />
        <Text style={text.title} accessibilityRole="header">
          {title}
        </Text>
        {children}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: withAlpha(colors.text, 0.4) },
  sheet: {
    maxHeight: '80%',
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
    paddingHorizontal: space[5],
    paddingBottom: space[4],
    gap: space[3],
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 5,
    borderRadius: 3,
    marginVertical: space[2],
    backgroundColor: colors.border,
  },
});
