import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StoreDropdown } from '@/features/context/store-dropdown';
import { NotificationBell } from '@/features/notifications/notification-bell';
import { colors, space, text } from '@/theme';

/** Top bar of the tab screens: the app name, or with `store` the store menu, and the bell. */
export function AppHeader({ store = false }: { store?: boolean }) {
  const { t } = useTranslation(['common']);
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingTop: insets.top + space[2] }]} testID="app-header">
      {store ? (
        <StoreDropdown style={styles.left} testID="plan-context" />
      ) : (
        <Text style={text.title} accessibilityRole="header">
          {t('common:appName')}
        </Text>
      )}
      <NotificationBell />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[3],
    paddingHorizontal: space[5],
    paddingBottom: space[2],
    backgroundColor: colors.bg,
  },
  left: { flexShrink: 1 },
});
