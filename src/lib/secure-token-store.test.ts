import { describe, expect, it } from 'vitest';
import { createSecureTokenStore, type KeyValueStorage } from './secure-token-store';

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const storage: KeyValueStorage = {
    getItemAsync: (k) => Promise.resolve(data.get(k) ?? null),
    setItemAsync: (k, v) => {
      data.set(k, v);
      return Promise.resolve();
    },
    deleteItemAsync: (k) => {
      data.delete(k);
      return Promise.resolve();
    },
  };
  return { data, storage };
}

describe('createSecureTokenStore', () => {
  it('persists the refresh token under gf.refreshToken and keeps the access token in memory', async () => {
    const { data, storage } = fakeStorage();
    const store = createSecureTokenStore(storage);
    await store.setTokens({ accessToken: 'a', refreshToken: 'r' });
    expect(data.get('gf.refreshToken')).toBe('r');
    expect([...data.values()]).not.toContain('a');
    expect(store.getAccessToken()).toBe('a');
  });

  it('reads a refresh token stored by an earlier launch', async () => {
    const { storage } = fakeStorage({ 'gf.refreshToken': 'r1' });
    const store = createSecureTokenStore(storage);
    expect(store.getAccessToken()).toBeNull();
    expect(await store.getRefreshToken()).toBe('r1');
  });

  it('shows the new access token synchronously and keeps the refresh token when omitted', async () => {
    const { data, storage } = fakeStorage({ 'gf.refreshToken': 'r1' });
    const store = createSecureTokenStore(storage);
    const pending = store.setTokens({ accessToken: 'a2' });
    expect(store.getAccessToken()).toBe('a2');
    await pending;
    expect(data.get('gf.refreshToken')).toBe('r1');
    expect(await store.getRefreshToken()).toBe('r1');
  });

  it('clears both tokens synchronously and removes the stored one', async () => {
    const { data, storage } = fakeStorage({ 'gf.refreshToken': 'r1' });
    const store = createSecureTokenStore(storage);
    await store.setTokens({ accessToken: 'a' });
    const pending = store.clear();
    expect(store.getAccessToken()).toBeNull();
    expect(await store.getRefreshToken()).toBeNull();
    await pending;
    expect(data.has('gf.refreshToken')).toBe(false);
  });

  it('does not resurrect a token whose read was in flight during clear', async () => {
    const { data, storage } = fakeStorage({ 'gf.refreshToken': 'r1' });
    const store = createSecureTokenStore(storage);
    const read = store.getRefreshToken();
    const cleared = store.clear();
    await Promise.all([read, cleared]);
    expect(await store.getRefreshToken()).toBeNull();
    expect(data.has('gf.refreshToken')).toBe(false);
  });

  it('keeps the rotated token for this session and removes the stale stored one when the write fails', async () => {
    const { data, storage } = fakeStorage({ 'gf.refreshToken': 'r1' });
    const store = createSecureTokenStore({
      ...storage,
      setItemAsync: () => Promise.reject(new Error('keychain locked')),
    });
    await expect(store.setTokens({ accessToken: 'a2', refreshToken: 'r2' })).rejects.toThrow(
      'keychain locked',
    );
    expect(await store.getRefreshToken()).toBe('r2');
    expect(data.has('gf.refreshToken')).toBe(false);
  });

  it('still fails the write when the stale token cannot be removed either', async () => {
    const { storage } = fakeStorage({ 'gf.refreshToken': 'r1' });
    const store = createSecureTokenStore({
      ...storage,
      setItemAsync: () => Promise.reject(new Error('keychain locked')),
      deleteItemAsync: () => Promise.reject(new Error('keychain locked')),
    });
    await expect(store.setTokens({ accessToken: 'a2', refreshToken: 'r2' })).rejects.toThrow(
      'keychain locked',
    );
  });
});
