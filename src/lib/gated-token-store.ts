import type { TokenStore } from '@kvnann/gastroflow-contracts';

export interface GatedTokenStore extends TokenStore {
  /** False once the identity changed after the latest refresh token read. */
  isCurrent(): boolean;
}

/**
 * Wraps the store handed to the API client. A refresh reads the refresh token first and writes
 * the rotated pair when the response arrives; if the identity changed in between (sign-out,
 * sign-in, expiry) that write belongs to a dead session and is dropped instead of resurrecting it.
 * The same holds for the clear a rejected refresh triggers: it must not wipe the newer session's tokens,
 * and for the expiry notification, which callers gate with `isCurrent`.
 */
export function createGatedTokenStore(
  inner: TokenStore,
  identityEpoch: () => number,
  currentUserId: () => string | null = () => null,
): GatedTokenStore {
  let readAt = identityEpoch();
  return {
    getAccessToken: () => inner.getAccessToken(),
    getRefreshToken: () => {
      readAt = identityEpoch();
      return inner.getRefreshToken();
    },
    setTokens: (tokens, meta) => {
      if (identityEpoch() !== readAt) return Promise.resolve();
      // Tokens issued for another account must not replace the signed-in one's.
      const signedIn = currentUserId();
      if (meta !== undefined && signedIn !== null && meta.userId !== signedIn) {
        return Promise.resolve();
      }
      return inner.setTokens(tokens, meta);
    },
    clear: () => (identityEpoch() === readAt ? inner.clear() : Promise.resolve()),
    isCurrent: () => identityEpoch() === readAt,
  };
}
