import { describe, expect, it } from 'vitest';
import type { KeyValueStorage } from '@/lib/secure-token-store';
import { createPendingLink, PENDING_LINK_KEY } from './pending-link';

const route = { pathname: '/plan', params: {} } as const;

function memoryStorage(): KeyValueStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItemAsync: (key) => Promise.resolve(data.get(key) ?? null),
    setItemAsync: (key, value) => {
      data.set(key, value);
      return Promise.resolve();
    },
    deleteItemAsync: (key) => {
      data.delete(key);
      return Promise.resolve();
    },
  };
}

describe('createPendingLink', () => {
  it('returns a saved link once', async () => {
    const link = createPendingLink(memoryStorage());
    await link.save(route);
    expect(await link.take('u1')).toEqual(route);
    expect(await link.take('u1')).toBeNull();
  });

  it('saves nothing while suppressed and again once released', async () => {
    const storage = memoryStorage();
    const link = createPendingLink(storage);
    link.suppress(true);
    await link.save(route);
    expect(storage.data.has(PENDING_LINK_KEY)).toBe(false);
    expect(await link.take('u1')).toBeNull();
    link.suppress(false);
    await link.save(route);
    expect(await link.take('u1')).toEqual(route);
  });

  it('forgets a link on clear', async () => {
    const link = createPendingLink(memoryStorage());
    await link.save(route);
    await link.clear();
    expect(await link.take('u1')).toBeNull();
  });

  it('keeps the link of an expired session for the same user only', async () => {
    const link = createPendingLink(memoryStorage());
    await link.save(route);
    link.setOwner('u1');
    expect(await link.take('u2')).toBeNull();
    await link.save(route);
    link.setOwner('u1');
    expect(await link.take('u1')).toEqual(route);
  });
});
