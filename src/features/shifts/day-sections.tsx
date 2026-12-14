import type { ReactElement, ReactNode } from 'react';
import { RefreshControl, SectionList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocale } from '@/lib/use-locale';
import { colors, space, text } from '@/theme';
import { formatDayHeading } from './format';

interface DaySectionsProps<T> {
  days: { date: string; items: T[] }[];
  today: string;
  renderItem: (item: T) => ReactElement;
  keyOf: (item: T) => string;
  refreshing: boolean;
  onRefresh: () => void;
  /** Shown above the list, e.g. the week switcher. */
  header?: ReactNode;
  /** Shown instead of the list when there is nothing to show. */
  empty?: ReactNode;
}

/** Shifts sectioned by store-local day with pull to refresh; the shell of "My shifts" and the store plan. */
export function DaySections<T>({
  days,
  today,
  renderItem,
  keyOf,
  refreshing,
  onRefresh,
  header,
  empty,
}: DaySectionsProps<T>) {
  const locale = useLocale();
  return (
    <SafeAreaView style={styles.safe} edges={['bottom', 'left', 'right']}>
      <SectionList
        sections={days.map((day) => ({ date: day.date, data: day.items }))}
        keyExtractor={keyOf}
        renderItem={({ item }) => renderItem(item)}
        renderSectionHeader={({ section }) => (
          <Text style={[text.label, styles.heading]} accessibilityRole="header">
            {formatDayHeading(section.date, locale, today)}
          </Text>
        )}
        ItemSeparatorComponent={Gap}
        stickySectionHeadersEnabled={false}
        ListHeaderComponent={header ? <View style={styles.header}>{header}</View> : undefined}
        ListEmptyComponent={empty ? <View style={styles.header}>{empty}</View> : undefined}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        contentContainerStyle={styles.content}
      />
    </SafeAreaView>
  );
}

function Gap() {
  return <View style={styles.gap} />;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space[4], paddingBottom: space[6] },
  header: { gap: space[3], marginBottom: space[3] },
  heading: { marginTop: space[4], marginBottom: space[2], color: colors.textMuted },
  gap: { height: space[2] },
});
