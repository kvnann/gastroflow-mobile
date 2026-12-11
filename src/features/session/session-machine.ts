import {
  ApiError,
  type Me,
  type TokenResponse,
  type TokenStore,
} from '@kvnann/gastroflow-contracts';

export type SessionState =
  { status: 'anonymous' } | { status: 'authenticated'; me: Me } | { status: 'offline' };

export type SessionStatus = SessionState | { status: 'loading' };

export interface BootstrapDeps {
  tokenStore: TokenStore;
  /** Resolves false when the server rejected the refresh token. */
  refresh(): Promise<boolean>;
  loadMe(): Promise<Me>;
}

function isUnreachable(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 0 || error.status >= 500);
}

/**
 * Restores the session on launch. An unreachable server keeps the stored token so the user
 * can retry instead of being signed out.
 */
export async function bootstrapSession(deps: BootstrapDeps): Promise<SessionState> {
  const { tokenStore } = deps;
  if ((await tokenStore.getRefreshToken()) === null) return { status: 'anonymous' };
  try {
    if (!(await deps.refresh())) return { status: 'anonymous' };
    return { status: 'authenticated', me: await deps.loadMe() };
  } catch (error) {
    if (isUnreachable(error)) return { status: 'offline' };
    await tokenStore.clear();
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
  subscribe: (listener: () => void) => () => void;
  start(): Promise<void>;
  retry(): Promise<void>;
  signIn(tokens: TokenResponse): Promise<void>;
  signOut(): Promise<void>;
  handleExpired(): void;
}

/** Framework-free session state holder; the React provider only subscribes to it. */
export function createSessionController(deps: SessionControllerDeps): SessionController {
  let state: SessionStatus = { status: 'loading' };
  // Bumped on every transition so a continuation started earlier cannot overwrite a newer one.
  let epoch = 0;
  const listeners = new Set<() => void>();

  function commit(next: SessionStatus): void {
    const previousId = state.status === 'authenticated' ? state.me.id : null;
    const nextId = next.status === 'authenticated' ? next.me.id : null;
    if (previousId !== null && previousId !== nextId) deps.clearCache();
    state = next;
    for (const listener of listeners) listener();
  }

  async function restore(mine: number): Promise<void> {
    const next = await bootstrapSession(deps);
    if (epoch === mine) commit(next);
  }

  return {
    getState: () => state,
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
      epoch += 1;
      return restore(epoch);
    },
    async signIn(tokens) {
      epoch += 1;
      const mine = epoch;
      deps.clearCache();
      await deps.tokenStore.setTokens({
        accessToken: tokens.accessToken,
        ...(tokens.refreshToken !== undefined ? { refreshToken: tokens.refreshToken } : {}),
      });
      let me: Me;
      try {
        me = await deps.loadMe();
      } catch (error) {
        if (epoch === mine) {
          await deps.tokenStore.clear();
          commit({ status: 'anonymous' });
        }
        throw error;
      }
      if (epoch === mine) commit({ status: 'authenticated', me });
    },
    async signOut() {
      epoch += 1;
      // Started before the clear so it reads the token; the store orders it ahead of the delete.
      const stored = deps.tokenStore.getRefreshToken();
      const cleared = deps.tokenStore.clear();
      commit({ status: 'anonymous' });
      try {
        await deps.logout(await stored);
      } catch {
        // The local session has already ended; an unreachable server must not block sign-out.
      }
      await cleared.catch(() => undefined);
    },
    handleExpired() {
      if (state.status === 'anonymous') return;
      epoch += 1;
      commit({ status: 'anonymous' });
    },
  };
}
