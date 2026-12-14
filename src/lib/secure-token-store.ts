import type { TokenStore } from '@kvnann/gastroflow-contracts';

/** The subset of expo-secure-store the token store needs; tests pass a Map-backed fake. */
export interface KeyValueStorage {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
}

export const REFRESH_TOKEN_KEY = 'gf.refreshToken';

/**
 * Token store that keeps the refresh token in secure storage and the access token in memory
 * only. The in-memory mirror lets `clear()` and `setTokens()` take effect synchronously, as the
 * API client relies on.
 */
export function createSecureTokenStore(storage: KeyValueStorage): TokenStore {
  let accessToken: string | null = null;
  // undefined = not read from storage yet.
  let refreshToken: string | null | undefined;
  // Storage operations run in call order so a clear can never be overtaken by an older write.
  let queue: Promise<unknown> = Promise.resolve();

  function enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const run = queue.then(operation, operation);
    queue = run.catch(() => undefined);
    return run;
  }

  return {
    getAccessToken: () => accessToken,
    getRefreshToken: () => {
      if (refreshToken !== undefined) return Promise.resolve(refreshToken);
      return enqueue(async () => {
        // A write or clear that ran while this read waited has already set the mirror.
        if (refreshToken !== undefined) return refreshToken;
        const stored = await storage.getItemAsync(REFRESH_TOKEN_KEY);
        refreshToken ??= stored;
        return refreshToken;
      });
    },
    setTokens: (tokens) => {
      accessToken = tokens.accessToken;
      if (tokens.refreshToken === undefined) return Promise.resolve();
      const next = tokens.refreshToken;
      refreshToken = next;
      return enqueue(async () => {
        try {
          await storage.setItemAsync(REFRESH_TOKEN_KEY, next);
        } catch (error) {
          // The server has rotated the token, so the stored one is dead; leaving it would make the
          // next launch present a used token. The session lasts in memory, then asks for a login.
          await storage.deleteItemAsync(REFRESH_TOKEN_KEY).catch(() => undefined);
          throw error;
        }
      });
    },
    clear: () => {
      accessToken = null;
      refreshToken = null;
      return enqueue(() => storage.deleteItemAsync(REFRESH_TOKEN_KEY));
    },
  };
}
