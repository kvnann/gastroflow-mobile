import { File, Paths } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import { withFreshInstallWipe } from './fresh-install-wipe';
import { LAST_CONTEXT_KEY } from '@/features/context/resolve-context';
import { PENDING_INVITE_KEY } from '@/features/invitations/pending-invitation';
import { PENDING_LINK_KEY } from '@/features/links/pending-link';
import { PUSH_RELEASE_KEY, PUSH_TOKEN_KEY } from '@/features/push/push-registration';
import { REFRESH_TOKEN_KEY, type KeyValueStorage } from './secure-token-store';

const options: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

const installMarker = new File(Paths.document, 'gf-installed');

/**
 * SecureStore with the keychain option baked in: readable after first unlock, never migrated to
 * another device. Entries that outlived an uninstall are removed on the first access.
 */
export const secureStorage: KeyValueStorage = withFreshInstallWipe(
  {
    getItemAsync: (key) => SecureStore.getItemAsync(key, options),
    setItemAsync: (key, value) => SecureStore.setItemAsync(key, value, options),
    deleteItemAsync: (key) => SecureStore.deleteItemAsync(key, options),
  },
  {
    exists: () => installMarker.exists,
    create: () => {
      installMarker.create();
    },
  },
  [
    REFRESH_TOKEN_KEY,
    LAST_CONTEXT_KEY,
    PENDING_INVITE_KEY,
    PUSH_TOKEN_KEY,
    PUSH_RELEASE_KEY,
    PENDING_LINK_KEY,
  ],
);
