import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { useAppContext } from '@/features/context/context-provider';
import { hasOnlyArchivedStores } from '@/features/context/resolve-context';
import { ContextSheet } from '@/features/context/context-sheet';
import { useSession } from '@/features/session/use-session';
import { colors, minTouchSize, radius, space, text } from '@/theme';

export default function HomeScreen() {
  const { t } = useTranslation(['home', 'nav', 'stores', 'common', 'account', 'app']);
  const { state } = useSession();
  const router = useRouter();
  const { status, memberships, membership, storeId, select, retry } = useAppContext();
  const [sheetOpen, setSheetOpen] = useState(false);
  const firstName = state.status === 'authenticated' ? state.me.firstName : '';
  const archivedOnly = hasOnlyArchivedStores(memberships);
  const store = membership?.stores.find((candidate) => candidate.id === storeId);

  return (
    <Screen edges={['bottom', 'left', 'right']}>
      {membership && store ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${membership.business.displayName}, ${store.name}. ${t('stores:switcher.label')}`}
          onPress={() => {
            setSheetOpen(true);
          }}
          style={styles.context}
          testID="home-context"
        >
          <Text style={text.muted} testID="home-business">
            {membership.business.displayName}
          </Text>
          <Text style={text.label} testID="home-store">
            {store.name}
          </Text>
        </Pressable>
      ) : null}
      <Text style={text.title} accessibilityRole="header" testID="home-greeting">
        {t('home:greeting', { firstName })}
      </Text>
      {status === 'ready' && membership ? (
        <Text style={text.body} testID="home-empty">
          {t('home:empty')}
        </Text>
      ) : null}
      {status === 'ready' && !membership && !archivedOnly ? (
        <View style={styles.notice} testID="home-no-business">
          <Text style={text.label} accessibilityRole="header">
            {t('home:noBusiness.title')}
          </Text>
          <Text style={text.body}>{t('home:noBusiness.description')}</Text>
        </View>
      ) : null}
      {status === 'ready' && !membership && archivedOnly ? (
        <View style={styles.notice} testID="home-archived-only">
          <Text style={text.label} accessibilityRole="header">
            {t('app:home.archivedOnly.title')}
          </Text>
          <Text style={text.body}>{t('app:home.archivedOnly.description')}</Text>
        </View>
      ) : null}
      {status === 'error' ? (
        <View style={styles.notice} testID="home-memberships-error">
          <Text style={text.body}>{t('common:offline.description')}</Text>
          <Button label={t('common:retry')} variant="secondary" onPress={retry} />
        </View>
      ) : null}
      <Button
        label={t('account:profile.title')}
        variant="secondary"
        onPress={() => {
          router.push('/profile');
        }}
        testID="home-profile"
      />
      <Button
        label={t('nav:account')}
        variant="secondary"
        onPress={() => {
          router.push('/settings');
        }}
        testID="home-settings"
      />
      <ContextSheet
        visible={sheetOpen}
        memberships={memberships}
        businessId={membership?.business.id ?? null}
        storeId={storeId}
        onSelect={(nextBusinessId, nextStoreId) => {
          setSheetOpen(false);
          void select(nextBusinessId, nextStoreId);
        }}
        onClose={() => {
          setSheetOpen(false);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  context: {
    minHeight: minTouchSize,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    paddingHorizontal: space[3],
  },
  notice: { gap: space[2] },
});
