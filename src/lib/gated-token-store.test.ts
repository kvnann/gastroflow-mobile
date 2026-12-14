import type { TokenStore } from '@kvnann/gastroflow-contracts';
import { describe, expect, it, vi } from 'vitest';
import { createGatedTokenStore } from './gated-token-store';

function fakeInner() {
  const inner = {
    getAccessToken: vi.fn<TokenStore['getAccessToken']>(() => 'a'),
    getRefreshToken: vi.fn<TokenStore['getRefreshToken']>(() => Promise.resolve('r')),
    setTokens: vi.fn<TokenStore['setTokens']>(() => Promise.resolve()),
    clear: vi.fn<TokenStore['clear']>(() => Promise.resolve()),
  };
  return inner;
}

describe('createGatedTokenStore', () => {
  it('passes reads through', async () => {
    const inner = fakeInner();
    const store = createGatedTokenStore(inner, () => 0);
    expect(store.getAccessToken()).toBe('a');
    expect(await store.getRefreshToken()).toBe('r');
  });

  it('writes rotated tokens while the identity is unchanged since the refresh token was read', async () => {
    const inner = fakeInner();
    const store = createGatedTokenStore(inner, () => 0);
    await store.getRefreshToken();
    await store.setTokens({ accessToken: 'a2', refreshToken: 'r2' });
    expect(inner.setTokens).toHaveBeenCalledWith({ accessToken: 'a2', refreshToken: 'r2' });
  });

  it('drops a rotated pair that arrives after the identity changed', async () => {
    const inner = fakeInner();
    let epoch = 0;
    const store = createGatedTokenStore(inner, () => epoch);
    await store.getRefreshToken();
    epoch += 1;
    await store.setTokens({ accessToken: 'a2', refreshToken: 'r2' });
    expect(inner.setTokens).not.toHaveBeenCalled();
  });

  it('clears when the identity is unchanged since the refresh token was read', async () => {
    const inner = fakeInner();
    const store = createGatedTokenStore(inner, () => 0);
    await store.getRefreshToken();
    await store.clear();
    expect(inner.clear).toHaveBeenCalledOnce();
  });

  it('drops a clear from a refresh that started under an earlier identity', async () => {
    const inner = fakeInner();
    let epoch = 0;
    const store = createGatedTokenStore(inner, () => epoch);
    await store.getRefreshToken();
    epoch += 1;
    await store.clear();
    expect(inner.clear).not.toHaveBeenCalled();
  });

  it('gates against the identity of the latest read, not an older one', async () => {
    const inner = fakeInner();
    let epoch = 0;
    const store = createGatedTokenStore(inner, () => epoch);
    await store.getRefreshToken();
    epoch += 1;
    await store.getRefreshToken();
    await store.clear();
    expect(inner.clear).toHaveBeenCalledOnce();
  });
});
