import type { KioskDeviceContext } from '@kvnann/gastroflow-contracts';
import { describe, expect, it } from 'vitest';
import type { KeyValueStorage } from '@/lib/secure-token-store';
import { createDeviceStore, DEVICE_CONTEXT_KEY, DEVICE_TOKEN_KEY } from './device-store';

const device: KioskDeviceContext = {
  deviceId: '0196a000-0000-7000-8000-000000000001',
  deviceName: 'Kasse 1',
  businessId: '0196a000-0000-7000-8000-000000000002',
  businessName: 'Gastro',
  storeId: '0196a000-0000-7000-8000-000000000003',
  storeName: 'Hauptbahnhof',
  timezone: 'Europe/Berlin',
  serverTime: '2027-01-01T10:00:00.000Z',
};

function memory(): { data: Map<string, string>; storage: KeyValueStorage } {
  const data = new Map<string, string>();
  return {
    data,
    storage: {
      getItemAsync: (key) => Promise.resolve(data.get(key) ?? null),
      setItemAsync: (key, value) => {
        data.set(key, value);
        return Promise.resolve();
      },
      deleteItemAsync: (key) => {
        data.delete(key);
        return Promise.resolve();
      },
    },
  };
}

describe('device store', () => {
  it('round-trips the token and context and exposes the token synchronously', async () => {
    const { storage } = memory();
    const store = createDeviceStore(storage);
    expect(store.token()).toBeNull();
    await store.save('t'.repeat(48), device);
    expect(store.token()).toBe('t'.repeat(48));

    const reopened = createDeviceStore(storage);
    expect(await reopened.load()).toEqual({ token: 't'.repeat(48), device });
    expect(reopened.token()).toBe('t'.repeat(48));
  });

  it('clears an unreadable context together with the token', async () => {
    const { storage, data } = memory();
    data.set(DEVICE_TOKEN_KEY, 'abc');
    data.set(DEVICE_CONTEXT_KEY, '{not json');
    const store = createDeviceStore(storage);
    expect(await store.load()).toBeNull();
    expect(store.token()).toBeNull();
    expect(data.size).toBe(0);
  });

  it('clears a context that does not match the schema', async () => {
    const { storage, data } = memory();
    data.set(DEVICE_TOKEN_KEY, 'abc');
    data.set(DEVICE_CONTEXT_KEY, JSON.stringify({ deviceId: 'x' }));
    expect(await createDeviceStore(storage).load()).toBeNull();
    expect(data.size).toBe(0);
  });

  it('removes both keys on clear and drops the token before the storage answers', async () => {
    const { storage, data } = memory();
    const store = createDeviceStore(storage);
    await store.save('t'.repeat(48), device);
    const cleared = store.clear();
    expect(store.token()).toBeNull();
    await cleared;
    expect(data.size).toBe(0);
  });

  it('keeps only the context after a revocation so the tablet can show the revoked screen', async () => {
    const { storage, data } = memory();
    const store = createDeviceStore(storage);
    await store.save('t'.repeat(48), device);
    await store.revoke();
    expect(store.token()).toBeNull();
    expect(data.has(DEVICE_TOKEN_KEY)).toBe(false);

    const reopened = createDeviceStore(storage);
    expect(await reopened.load()).toBeNull();
    expect(await reopened.loadRevoked()).toEqual(device);
    await reopened.clear();
    expect(data.size).toBe(0);
  });

  it('does not report a context without a token as revoked when it is corrupt', async () => {
    const { storage, data } = memory();
    data.set(DEVICE_CONTEXT_KEY, 'nope');
    expect(await createDeviceStore(storage).loadRevoked()).toBeNull();
    expect(data.size).toBe(0);
  });
});
