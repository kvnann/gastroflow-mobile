import type { KeyValueStorage } from './secure-token-store';

/** A flag stored outside the keychain, so it disappears with the app's files on uninstall. */
export interface InstallMarker {
  exists(): boolean | Promise<boolean>;
  create(): void | Promise<void>;
}

/**
 * iOS keeps Keychain items when an app is uninstalled, so a reinstall would restore the previous
 * user's session. The first storage access after an install, detected by the missing marker,
 * deletes the given keys before anything can read them.
 */
export function withFreshInstallWipe(
  storage: KeyValueStorage,
  marker: InstallMarker,
  keys: readonly string[],
): KeyValueStorage {
  let ready: Promise<void> | undefined;

  async function check(): Promise<void> {
    try {
      if (await marker.exists()) return;
      // The marker comes first: if it cannot be written the keys are kept, rather than wiping
      // a valid session on every launch.
      await marker.create();
    } catch {
      return;
    }
    for (const key of keys) await storage.deleteItemAsync(key).catch(() => undefined);
  }

  const once = (): Promise<void> => (ready ??= check());

  return {
    getItemAsync: async (key) => {
      await once();
      return storage.getItemAsync(key);
    },
    setItemAsync: async (key, value) => {
      await once();
      return storage.setItemAsync(key, value);
    },
    deleteItemAsync: async (key) => {
      await once();
      return storage.deleteItemAsync(key);
    },
  };
}
