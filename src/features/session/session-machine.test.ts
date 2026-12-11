import { ApiError, createMemoryTokenStore, type Me } from '@kvnann/gastroflow-contracts';
import { describe, expect, it, vi } from 'vitest';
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
    const refresh = vi.fn().mockRejectedValue(new ApiError(400, 'INVALID_RESPONSE'));
    expect(await bootstrapSession({ tokenStore, refresh, loadMe: vi.fn() })).toEqual({
      status: 'anonymous',
    });
    expect(await tokenStore.getRefreshToken()).toBeNull();
    expect(tokenStore.getAccessToken()).toBeNull();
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
    expect(controller.getState()).toEqual({ status: 'anonymous' });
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
    expect(controller.getState()).toEqual({ status: 'anonymous' });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(clearCache).toHaveBeenCalledTimes(1);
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
