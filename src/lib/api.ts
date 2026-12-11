import { createApiClient } from '@kvnann/gastroflow-contracts';
import { getConfig } from '@/config';
import { secureStorage } from './secure-storage';
import { createSecureTokenStore } from './secure-token-store';

export const tokenStore = createSecureTokenStore(secureStorage);

let expiredListener: (() => void) | null = null;

/** Registers the single listener told when the server ends the session. */
export function onSessionExpired(listener: (() => void) | null): void {
  expiredListener = listener;
}

export const api = createApiClient({
  baseUrl: getConfig().apiUrl,
  clientKind: 'mobile',
  tokenStore,
  // Resolved per call: the client would otherwise capture the global fetch at import time.
  fetchFn: (input, init) => fetch(input, init),
  onSessionExpired: () => {
    expiredListener?.();
  },
});
