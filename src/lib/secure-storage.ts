import { File, Paths } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import { withFreshInstallWipe } from './fresh-install-wipe';
import type { KeyValueStorage } from './secure-token-store';
import { wipedKeys } from './wiped-keys';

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
  wipedKeys,
);
