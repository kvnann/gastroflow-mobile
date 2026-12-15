import type { ReactElement, ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  type RefreshControlProps,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { TAB_BAR_CLEARANCE } from '@/components/floating-tab-bar';
import { colors, space } from '@/theme';

/**
 * Safe-area aware, keyboard avoiding, scrollable page container. `tabBar` adds room at the
 * bottom for the floating tab bar.
 */
export function Screen({
  children,
  edges,
  tabBar = false,
  refreshControl,
  alignTop = false,
}: {
  children: ReactNode;
  edges?: Edge[];
  tabBar?: boolean;
  /** Pull-to-refresh, e.g. from `usePullToRefresh`. */
  refreshControl?: ReactElement<RefreshControlProps>;
  /** Start the content at the top instead of centring it. */
  alignTop?: boolean;
}) {
  return (
    <SafeAreaView style={styles.safe} edges={edges ?? ['top', 'bottom', 'left', 'right']}>
      <KeyboardAvoidingView
        style={styles.flex}
        // Android is edge-to-edge, so the window no longer resizes for the keyboard on its own.
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={[styles.content, tabBar && styles.tabBar, alignTop && styles.top]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={refreshControl}
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  content: { flexGrow: 1, gap: space[4], padding: space[5], justifyContent: 'center' },
  tabBar: { paddingBottom: TAB_BAR_CLEARANCE },
  top: { justifyContent: 'flex-start', paddingTop: space[6] },
});
