import {
  ApiError,
  type Me,
  type TokenResponse,
  type TokenStore,
} from '@kvnann/gastroflow-contracts';

export type SessionState =
  /** `expired` is set when a stored session ended because the server rejected it, until the login screen has shown the notice. */
  | { status: 'anonymous'; expired?: true }
  | { status: 'authenticated'; me: Me }
  | { status: 'offline'; retrying?: true };

export type SessionStatus = SessionState | { status: 'loading' };

export interface BootstrapDeps {
  tokenStore: TokenStore;
  /** Resolves false when the server rejected the refresh token. */
  refresh(): Promise<boolean>;
  loadMe(): Promise<Me>;
}

// 408, 429 and an unreadable response say nothing about the token: a proxy or a backend change
// must not sign the user out while the server-side session is still alive.
function isUnreachable(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.status === 0 ||
      error.status >= 500 ||
      error.status === 408 ||
      error.status === 429 ||
      error.code === 'INVALID_RESPONSE')
  );
}

/**
 * Restores the session on launch. An unreachable server keeps the stored token so the user
 * can retry instead of being signed out.
 */
export async function bootstrapSession(deps: BootstrapDeps): Promise<SessionState> {
  const { tokenStore } = deps;
  try {
    if ((await tokenStore.getRefreshToken()) === null) return { status: 'anonymous' };
    if (!(await deps.refresh())) return { status: 'anonymous', expired: true };
    return { status: 'authenticated', me: await deps.loadMe() };
  } catch (error) {
    if (isUnreachable(error)) return { status: 'offline' };
    // Best effort: a broken keychain must still end in the sign-in screen, never in a stuck splash.
    await tokenStore.clear().catch(() => undefined);
    return { status: 'anonymous' };
  }
}

export interface SessionControllerDeps extends BootstrapDeps {
  /** Ends the server session; receives the refresh token captured before the local sign-out. */
  logout(refreshToken: string | null): Promise<void>;
  /** Drops every cached query of the previous identity. */
  clearCache(): void;
}

export interface SessionController {
  getState: () => SessionStatus;
  /** Changes on sign-in, sign-out and expiry only; token writes from an older identity are dropped. */
  getIdentityEpoch: () => number;
  subscribe: (listener: () => void) => () => void;
  start(): Promise<void>;
  retry(): Promise<void>;
  signIn(tokens: TokenResponse): Promise<void>;
  signOut(): Promise<void>;
  /** Replaces the cached profile after a successful update; false when it is not the signed-in user. */
  applyMe(me: Me): boolean;
  handleExpired(): void;
  /** Clears the expiry flag once the notice has been shown; no other transition. */
  dismissExpiredNotice(): void;
}

/** Framework-free session state holder; the React provider only subscribes to it. */
export function createSessionController(deps: SessionControllerDeps): SessionController {
  let state: SessionStatus = { status: 'loading' };
  // Bumped on every transition so a continuation started earlier cannot overwrite a newer one.
  let epoch = 0;
  let identityEpoch = 0;
  const listeners = new Set<() => void>();

  function commit(next: SessionStatus): void {
    const previousId = state.status === 'authenticated' ? state.me.id : null;
    const nextId = next.status === 'authenticated' ? next.me.id : null;
    if (previousId !== null && previousId !== nextId) deps.clearCache();
    state = next;
    for (const listener of listeners) listener();
  }

  async function restore(mine: number): Promise<void> {
    // A superseded bootstrap must not touch the store: a newer sign-in owns it.
    const tokenStore: TokenStore = {
      getAccessToken: () => deps.tokenStore.getAccessToken(),
      getRefreshToken: () => deps.tokenStore.getRefreshToken(),
      setTokens: (tokens) => deps.tokenStore.setTokens(tokens),
      clear: () => (epoch === mine ? deps.tokenStore.clear() : Promise.resolve()),
    };
    const next = await bootstrapSession({ ...deps, tokenStore }).catch((): SessionState => ({
      status: 'anonymous',
    }));
    if (epoch === mine) commit(next);
  }

  return {
    getState: () => state,
    getIdentityEpoch: () => identityEpoch,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    start() {
      epoch += 1;
      return restore(epoch);
    },
    retry() {
      if (state.status === 'offline' && state.retrying) return Promise.resolve();
      epoch += 1;
      if (state.status === 'offline') commit({ status: 'offline', retrying: true });
      return restore(epoch);
    },
    async signIn(tokens) {
      epoch += 1;
      identityEpoch += 1;
      const mine = epoch;
      deps.clearCache();
      let me: Me;
      try {
        await deps.tokenStore.setTokens({
          accessToken: tokens.accessToken,
          ...(tokens.refreshToken !== undefined ? { refreshToken: tokens.refreshToken } : {}),
        });
        me = await deps.loadMe();
      } catch (error) {
        if (epoch === mine) {
          await deps.tokenStore.clear().catch(() => undefined);
          commit({ status: 'anonymous' });
        }
        throw error;
      }
      if (epoch === mine) commit({ status: 'authenticated', me });
    },
    async signOut() {
      epoch += 1;
      identityEpoch += 1;
      // Started before the clear so it reads the token; the store orders it ahead of the delete.
      const stored = deps.tokenStore.getRefreshToken();
      const cleared = deps.tokenStore.clear().catch(() => undefined);
      commit({ status: 'anonymous' });
      try {
        await deps.logout(await stored);
      } catch {
        // The local session has already ended; an unreachable server must not block sign-out.
      }
      await cleared;
    },
    applyMe(me) {
      if (state.status !== 'authenticated' || state.me.id !== me.id) return false;
      // Newer than any restore still in flight, so that one must not overwrite it.
      epoch += 1;
      commit({ status: 'authenticated', me });
      return true;
    },
    handleExpired() {
      if (state.status === 'anonymous') return;
      epoch += 1;
      identityEpoch += 1;
      commit({ status: 'anonymous', expired: true });
    },
    dismissExpiredNotice() {
      if (state.status === 'anonymous' && state.expired) commit({ status: 'anonymous' });
    },
  };
}
