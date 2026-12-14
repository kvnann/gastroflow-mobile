import type { TokenStore } from '@kvnann/gastroflow-contracts';

/**
 * Wraps the store handed to the API client. A refresh reads the refresh token first and writes
 * the rotated pair when the response arrives; if the identity changed in between (sign-out,
 * sign-in, expiry) that write belongs to a dead session and is dropped instead of resurrecting it.
 * The same holds for the clear a rejected refresh triggers: it must not wipe the newer session's tokens.
 */
export function createGatedTokenStore(inner: TokenStore, identityEpoch: () => number): TokenStore {
  let readAt = identityEpoch();
  return {
    getAccessToken: () => inner.getAccessToken(),
    getRefreshToken: () => {
      readAt = identityEpoch();
      return inner.getRefreshToken();
    },
    setTokens: (tokens) =>
      identityEpoch() === readAt ? inner.setTokens(tokens) : Promise.resolve(),
    clear: () => (identityEpoch() === readAt ? inner.clear() : Promise.resolve()),
  };
}
