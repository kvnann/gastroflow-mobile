import { ApiError, createMemoryTokenStore, type Me } from '@kvnann/gastroflow-contracts';
import { describe, expect, it, vi } from 'vitest';
import { createGatedTokenStore } from '@/lib/gated-token-store';
import { bootstrapSession, createSessionController } from './session-machine';

const mia: Me = {
  id: '0190a000-0000-7000-8000-000000000001',
  email: 'mia@example.com',
  firstName: 'Mia',
  lastName: 'Schneider',
  locale: 'de',
  emailVerified: true,
  twoFactorEnabled: false,
  isPlatformAdmin: false,
};
const noah: Me = { ...mia, id: '0190a000-0000-7000-8000-000000000002', email: 'noah@example.com' };

async function storeWith(refreshToken: string | null) {
  const store = createMemoryTokenStore();
  if (refreshToken !== null) await store.setTokens({ accessToken: 'a0', refreshToken });
  return store;
}

describe('bootstrapSession', () => {
  it('no stored token → anonymous without network call', async () => {
    const refresh = vi.fn<() => Promise<boolean>>();
    const loadMe = vi.fn<() => Promise<Me>>();
    const tokenStore = await storeWith(null);
    expect(await bootstrapSession({ tokenStore, refresh, loadMe })).toEqual({
      status: 'anonymous',
    });
    expect(refresh).not.toHaveBeenCalled();
    expect(loadMe).not.toHaveBeenCalled();
  });

  it('revoked token → refresh resolves false, store empty, anonymous', async () => {
    const tokenStore = await storeWith('r1');
    // The real client clears the store itself before resolving false.
    const refresh = vi.fn(async () => {
      await tokenStore.clear();
      return false;
    });
    const loadMe = vi.fn<() => Promise<Me>>();
    expect(await bootstrapSession({ tokenStore, refresh, loadMe })).toEqual({
      status: 'anonymous',
      expired: true,
    });
    expect(await tokenStore.getRefreshToken()).toBeNull();
    expect(loadMe).not.toHaveBeenCalled();
  });

  it('network error keeps the token and reports offline', async () => {
    const tokenStore = await storeWith('r1');
    const refresh = vi.fn().mockRejectedValue(new ApiError(0, 'NETWORK_ERROR'));
    expect(await bootstrapSession({ tokenStore, refresh, loadMe: vi.fn() })).toEqual({
      status: 'offline',
    });
    expect(await tokenStore.getRefreshToken()).toBe('r1');
  });

  it('server error keeps the token and reports offline', async () => {
    const tokenStore = await storeWith('r1');
    const refresh = vi.fn().mockRejectedValue(new ApiError(503, 'INTERNAL'));
    expect(await bootstrapSession({ tokenStore, refresh, loadMe: vi.fn() })).toEqual({
      status: 'offline',
    });
    expect(await tokenStore.getRefreshToken()).toBe('r1');
  });

  it('any other error clears the store and ends anonymous', async () => {
    const tokenStore = await storeWith('r1');
    const refresh = vi.fn().mockRejectedValue(new ApiError(400, 'VALIDATION_FAILED'));
    expect(await bootstrapSession({ tokenStore, refresh, loadMe: vi.fn() })).toEqual({
      status: 'anonymous',
    });
    expect(await tokenStore.getRefreshToken()).toBeNull();
    expect(tokenStore.getAccessToken()).toBeNull();
  });

  it.each([
    [408, 'INTERNAL'],
    [429, 'RATE_LIMITED'],
    [200, 'INVALID_RESPONSE'],
  ] as const)('status %i %s keeps the token and reports offline', async (status, code) => {
    const tokenStore = await storeWith('r1');
    const refresh = vi.fn().mockRejectedValue(new ApiError(status, code));
    expect(await bootstrapSession({ tokenStore, refresh, loadMe: vi.fn() })).toEqual({
      status: 'offline',
    });
    expect(await tokenStore.getRefreshToken()).toBe('r1');
  });

  it('success loads the profile and authenticates', async () => {
    const tokenStore = await storeWith('r1');
    const refresh = vi.fn().mockResolvedValue(true);
    const loadMe = vi.fn().mockResolvedValue(mia);
    expect(await bootstrapSession({ tokenStore, refresh, loadMe })).toEqual({
      status: 'authenticated',
      me: mia,
    });
  });

  it('loadMe failing with a network error reports offline and keeps the token', async () => {
    const tokenStore = await storeWith('r1');
    const refresh = vi.fn().mockResolvedValue(true);
    const loadMe = vi.fn().mockRejectedValue(new ApiError(0, 'NETWORK_ERROR'));
    expect(await bootstrapSession({ tokenStore, refresh, loadMe })).toEqual({
      status: 'offline',
    });
    expect(await tokenStore.getRefreshToken()).toBe('r1');
  });
});

function setup(stored: string | null = 'r1') {
  const tokenStore = createMemoryTokenStore();
  const clearCache = vi.fn();
  const deps = {
    tokenStore,
    refresh: vi.fn<() => Promise<boolean>>().mockResolvedValue(true),
    loadMe: vi.fn<() => Promise<Me>>().mockResolvedValue(mia),
    logout: vi.fn<(refreshToken: string | null) => Promise<void>>().mockResolvedValue(undefined),
    clearCache,
  };
  const ready =
    stored === null
      ? Promise.resolve()
      : tokenStore.setTokens({ accessToken: 'a0', refreshToken: stored });
  return { deps, tokenStore, clearCache, ready };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('createSessionController', () => {
  it('starts loading and commits the restored session', async () => {
    const { deps, ready } = setup();
    await ready;
    const controller = createSessionController(deps);
    expect(controller.getState()).toEqual({ status: 'loading' });
    await controller.start();
    expect(controller.getState()).toEqual({ status: 'authenticated', me: mia });
  });

  it('a superseded restore never commits', async () => {
    const { deps, ready } = setup();
    await ready;
    const slow = deferred<Me>();
    deps.loadMe.mockReturnValueOnce(slow.promise);
    const controller = createSessionController(deps);
    const started = controller.start();
    await vi.waitFor(() => {
      expect(deps.loadMe).toHaveBeenCalled();
    });
    controller.handleExpired();
    slow.resolve(mia);
    await started;
    expect(controller.getState()).toEqual({ status: 'anonymous', expired: true });
  });

  it('retry leaves offline once the network is back', async () => {
    const { deps, ready } = setup();
    await ready;
    deps.refresh.mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR'));
    const controller = createSessionController(deps);
    await controller.start();
    expect(controller.getState()).toEqual({ status: 'offline' });
    await controller.retry();
    expect(controller.getState()).toEqual({ status: 'authenticated', me: mia });
  });

  it('signIn stores tokens, loads the profile and clears the cache first', async () => {
    const { deps, tokenStore, clearCache } = setup(null);
    const controller = createSessionController(deps);
    await controller.start();
    expect(controller.getState()).toEqual({ status: 'anonymous' });
    clearCache.mockClear();
    await controller.signIn({
      userId: mia.id,
      accessToken: 'a1',
      accessTokenExpiresAt: '2030-01-01T00:00:00.000Z',
      refreshToken: 'r2',
    });
    expect(clearCache).toHaveBeenCalled();
    expect(tokenStore.getAccessToken()).toBe('a1');
    expect(await tokenStore.getRefreshToken()).toBe('r2');
    expect(controller.getState()).toEqual({ status: 'authenticated', me: mia });
  });

  it('a superseded signIn never commits', async () => {
    const { deps } = setup(null);
    const slow = deferred<Me>();
    deps.loadMe.mockReturnValueOnce(slow.promise);
    const controller = createSessionController(deps);
    await controller.start();
    const signingIn = controller.signIn({
      userId: mia.id,
      accessToken: 'a1',
      accessTokenExpiresAt: '2030-01-01T00:00:00.000Z',
      refreshToken: 'r2',
    });
    await vi.waitFor(() => {
      expect(deps.loadMe).toHaveBeenCalled();
    });
    await controller.signOut();
    slow.resolve(noah);
    await signingIn;
    expect(controller.getState()).toEqual({ status: 'anonymous' });
  });

  it('signIn clears the tokens and rethrows when the profile cannot be loaded', async () => {
    const { deps, tokenStore } = setup(null);
    deps.loadMe.mockRejectedValueOnce(new ApiError(500, 'INTERNAL'));
    const controller = createSessionController(deps);
    await controller.start();
    await expect(
      controller.signIn({
        userId: mia.id,
        accessToken: 'a1',
        accessTokenExpiresAt: '2030-01-01T00:00:00.000Z',
        refreshToken: 'r2',
      }),
    ).rejects.toBeInstanceOf(ApiError);
    expect(tokenStore.getAccessToken()).toBeNull();
    expect(await tokenStore.getRefreshToken()).toBeNull();
    expect(controller.getState()).toEqual({ status: 'anonymous' });
  });

  it('signOut ends the session locally before the network logout settles', async () => {
    const { deps, tokenStore, clearCache, ready } = setup();
    await ready;
    const controller = createSessionController(deps);
    await controller.start();
    clearCache.mockClear();
    const logout = deferred<undefined>();
    deps.logout.mockReturnValueOnce(logout.promise);
    const signingOut = controller.signOut();
    expect(controller.getState()).toEqual({ status: 'anonymous' });
    expect(tokenStore.getAccessToken()).toBeNull();
    expect(await tokenStore.getRefreshToken()).toBeNull();
    expect(clearCache).toHaveBeenCalled();
    await vi.waitFor(() => {
      expect(deps.logout).toHaveBeenCalledWith('r1');
    });
    logout.resolve(undefined);
    await signingOut;
  });

  it('signOut survives a failing network logout', async () => {
    const { deps, ready } = setup();
    await ready;
    deps.logout.mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR'));
    const controller = createSessionController(deps);
    await controller.start();
    await expect(controller.signOut()).resolves.toBeUndefined();
    expect(controller.getState()).toEqual({ status: 'anonymous' });
  });

  it('session expiry goes anonymous once and clears the cache', async () => {
    const { deps, clearCache, ready } = setup();
    await ready;
    const controller = createSessionController(deps);
    await controller.start();
    clearCache.mockClear();
    const listener = vi.fn();
    controller.subscribe(listener);
    controller.handleExpired();
    controller.handleExpired();
    expect(controller.getState()).toEqual({ status: 'anonymous', expired: true });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(clearCache).toHaveBeenCalledTimes(1);
  });

  it('shows the expiry notice once: dismissing clears the flag, sign-out never sets it', async () => {
    const { deps, ready } = setup();
    await ready;
    const controller = createSessionController(deps);
    await controller.start();
    controller.handleExpired();
    controller.dismissExpiredNotice();
    expect(controller.getState()).toEqual({ status: 'anonymous' });

    const second = createSessionController(setup().deps);
    await second.start();
    await second.signOut();
    expect(second.getState()).toEqual({ status: 'anonymous' });
  });

  it('clears the cache when the restored identity replaces another', async () => {
    const { deps, clearCache, ready } = setup();
    await ready;
    const controller = createSessionController(deps);
    await controller.start();
    clearCache.mockClear();
    deps.loadMe.mockResolvedValueOnce(noah);
    await controller.retry();
    expect(controller.getState()).toEqual({ status: 'authenticated', me: noah });
    expect(clearCache).toHaveBeenCalled();
  });
});

const credentials = {
  userId: mia.id,
  accessToken: 'a1',
  accessTokenExpiresAt: '2030-01-01T00:00:00.000Z',
  refreshToken: 'r2',
};

/** Mimics the API client: reads the token, waits for the server, then writes the rotated pair. */
function racing(stored = 'r1') {
  const base = setup(stored);
  const controllerRef: { current?: ReturnType<typeof createSessionController> } = {};
  const gated = createGatedTokenStore(
    base.tokenStore,
    () => controllerRef.current?.getIdentityEpoch() ?? 0,
  );
  const gates: ReturnType<typeof deferred<undefined>>[] = [];
  base.deps.refresh.mockImplementation(async () => {
    const gate = deferred<undefined>();
    gates.push(gate);
    await gated.getRefreshToken();
    await gate.promise;
    await gated.setTokens({ accessToken: 'stale-a', refreshToken: 'stale-r' });
    return true;
  });
  const controller = createSessionController(base.deps);
  controllerRef.current = controller;
  return { ...base, controller, gates };
}

describe('session races', () => {
  it('signOut during bootstrap leaves the store empty and the state anonymous', async () => {
    const { controller, tokenStore, gates, ready } = racing();
    await ready;
    const started = controller.start();
    await vi.waitFor(() => {
      expect(gates).toHaveLength(1);
    });
    await controller.signOut();
    gates[0]?.resolve(undefined);
    await started;
    expect(controller.getState()).toEqual({ status: 'anonymous' });
    expect(tokenStore.getAccessToken()).toBeNull();
    expect(await tokenStore.getRefreshToken()).toBeNull();
  });

  it('signIn during bootstrap keeps the new tokens and user', async () => {
    const { controller, tokenStore, deps, gates, ready } = racing();
    await ready;
    const started = controller.start();
    await vi.waitFor(() => {
      expect(gates).toHaveLength(1);
    });
    deps.loadMe.mockResolvedValue(noah);
    await controller.signIn(credentials);
    gates[0]?.resolve(undefined);
    await started;
    expect(controller.getState()).toEqual({ status: 'authenticated', me: noah });
    expect(tokenStore.getAccessToken()).toBe('a1');
    expect(await tokenStore.getRefreshToken()).toBe('r2');
  });

  it('a stale failing bootstrap does not clear a newer sign-in', async () => {
    const { tokenStore, deps, ready } = setup();
    await ready;
    const slow = deferred<boolean>();
    deps.refresh.mockReturnValueOnce(slow.promise);
    const sessionController = createSessionController(deps);
    const started = sessionController.start();
    await vi.waitFor(() => {
      expect(deps.refresh).toHaveBeenCalled();
    });
    deps.loadMe.mockResolvedValue(noah);
    await sessionController.signIn(credentials);
    slow.reject(new ApiError(400, 'INVALID_RESPONSE'));
    await started;
    expect(tokenStore.getAccessToken()).toBe('a1');
    expect(await tokenStore.getRefreshToken()).toBe('r2');
    expect(sessionController.getState()).toEqual({ status: 'authenticated', me: noah });
  });

  it('retry twice commits one result and ignores the second tap', async () => {
    const { deps, ready } = setup();
    await ready;
    deps.refresh.mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR'));
    const controller = createSessionController(deps);
    await controller.start();
    const slow = deferred<boolean>();
    deps.refresh.mockReturnValueOnce(slow.promise);
    const first = controller.retry();
    expect(controller.getState()).toEqual({ status: 'offline', retrying: true });
    await controller.retry();
    expect(deps.refresh).toHaveBeenCalledTimes(2);
    const listener = vi.fn();
    controller.subscribe(listener);
    slow.resolve(true);
    await first;
    expect(listener).toHaveBeenCalledTimes(1);
    expect(controller.getState()).toEqual({ status: 'authenticated', me: mia });
  });

  it('expiry after signOut is not a second transition', async () => {
    const { deps, ready } = setup();
    await ready;
    const controller = createSessionController(deps);
    await controller.start();
    await controller.signOut();
    const listener = vi.fn();
    controller.subscribe(listener);
    controller.handleExpired();
    expect(listener).not.toHaveBeenCalled();
  });
});

describe('storage failures', () => {
  it('a throwing storage read ends bootstrap anonymous instead of hanging', async () => {
    const tokenStore = createMemoryTokenStore();
    vi.spyOn(tokenStore, 'getRefreshToken').mockRejectedValue(new Error('keychain locked'));
    const state = await bootstrapSession({ tokenStore, refresh: vi.fn(), loadMe: vi.fn() });
    expect(state).toEqual({ status: 'anonymous' });
  });

  it('a throwing clear does not stop start from committing', async () => {
    const { deps } = setup();
    vi.spyOn(deps.tokenStore, 'getRefreshToken').mockRejectedValue(new Error('keychain locked'));
    vi.spyOn(deps.tokenStore, 'clear').mockRejectedValue(new Error('keychain locked'));
    const controller = createSessionController(deps);
    await controller.start();
    expect(controller.getState()).toEqual({ status: 'anonymous' });
  });

  it('signIn clears the in-memory tokens and rejects when the write fails', async () => {
    const { deps, tokenStore } = setup(null);
    const controller = createSessionController(deps);
    await controller.start();
    vi.spyOn(tokenStore, 'setTokens').mockImplementationOnce(() => {
      return Promise.reject(new Error('write failed'));
    });
    await expect(controller.signIn(credentials)).rejects.toThrow('write failed');
    expect(tokenStore.getAccessToken()).toBeNull();
    expect(controller.getState()).toEqual({ status: 'anonymous' });
  });
});

describe('applyMe', () => {
  it('replaces the profile of the signed-in user', async () => {
    const { deps } = setup();
    const controller = createSessionController(deps);
    await controller.start();
    expect(controller.applyMe({ ...mia, locale: 'en' })).toBe(true);
    expect(controller.getState()).toEqual({
      status: 'authenticated',
      me: { ...mia, locale: 'en' },
    });
  });

  it('ignores a profile of another user or without a session', async () => {
    const { deps } = setup();
    const controller = createSessionController(deps);
    expect(controller.applyMe(mia)).toBe(false);
    await controller.start();
    expect(controller.applyMe(noah)).toBe(false);
    expect(controller.getState()).toEqual({ status: 'authenticated', me: mia });
  });
});
