import { createApiClient } from '@kvnann/gastroflow-contracts';
import { getConfig } from '@/config';
import { secureStorage } from './secure-storage';
import { createGatedTokenStore } from './gated-token-store';
import { createSecureTokenStore } from './secure-token-store';

export const tokenStore = createSecureTokenStore(secureStorage);

let identityEpoch: () => number = () => 0;

/** Supplies the session's identity epoch so stale refresh writes can be dropped. */
export function bindIdentityEpoch(source: () => number): void {
  identityEpoch = source;
}

let expiredListener: (() => void) | null = null;

/** Registers the single listener told when the server ends the session. */
export function onSessionExpired(listener: (() => void) | null): void {
  expiredListener = listener;
}

let signedInUserId: () => string | null = () => null;

/** Supplies the signed-in user's id so tokens issued for another account are dropped. */
export function bindSignedInUser(source: () => string | null): void {
  signedInUserId = source;
}

const gatedTokenStore = createGatedTokenStore(
  tokenStore,
  () => identityEpoch(),
  () => signedInUserId(),
);

export const api = createApiClient({
  baseUrl: getConfig().apiUrl,
  clientKind: 'mobile',
  tokenStore: gatedTokenStore,
  // Resolved per call: the client would otherwise capture the global fetch at import time.
  fetchFn: (input, init) => fetch(input, init),
  onSessionExpired: () => {
    // A refresh that began under an earlier identity must not end the current user's session.
    if (gatedTokenStore.isCurrent()) expiredListener?.();
  },
});
