import * as SecureStore from 'expo-secure-store';
import type { KeyValueStorage } from './secure-token-store';

const options: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

/** SecureStore with the keychain option baked in: readable after first unlock, never migrated to another device. */
export const secureStorage: KeyValueStorage = {
  getItemAsync: (key) => SecureStore.getItemAsync(key, options),
  setItemAsync: (key, value) => SecureStore.setItemAsync(key, value, options),
  deleteItemAsync: (key) => SecureStore.deleteItemAsync(key, options),
};
