import { describe, expect, test } from 'vitest';
import type { KeyValueStorage } from '@/lib/secure-token-store';
import {
  createPendingInvitation,
  parseInviteToken,
  PENDING_INVITE_KEY,
} from './pending-invitation';

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const storage: KeyValueStorage = {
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
  return { data, storage };
}

const failing: KeyValueStorage = {
  getItemAsync: () => Promise.reject(new Error('keychain')),
  setItemAsync: () => Promise.reject(new Error('keychain')),
  deleteItemAsync: () => Promise.reject(new Error('keychain')),
};

describe('pendingInvitation', () => {
  test('take returns the token once, then null', async () => {
    const { storage, data } = fakeStorage();
    const pending = createPendingInvitation(storage);
    await pending.save('abc123');
    expect(data.get(PENDING_INVITE_KEY)).toBe('abc123');
    expect(await pending.take()).toBe('abc123');
    expect(await pending.take()).toBeNull();
    expect(data.has(PENDING_INVITE_KEY)).toBe(false);
  });

  test('a token stored by an earlier launch is returned once', async () => {
    const { storage } = fakeStorage({ [PENDING_INVITE_KEY]: 'from-last-launch' });
    const pending = createPendingInvitation(storage);
    expect(await pending.take()).toBe('from-last-launch');
    expect(await pending.take()).toBeNull();
  });

  test('a later save replaces the earlier token', async () => {
    const { storage } = fakeStorage();
    const pending = createPendingInvitation(storage);
    await pending.save('first');
    await pending.save('second');
    expect(await pending.take()).toBe('second');
  });

  test('clear forgets the token in memory and storage', async () => {
    const { storage, data } = fakeStorage();
    const pending = createPendingInvitation(storage);
    await pending.save('abc123');
    await pending.clear();
    expect(data.has(PENDING_INVITE_KEY)).toBe(false);
    expect(await pending.take()).toBeNull();
  });

  test('a save followed by a clear without awaiting ends empty', async () => {
    const { storage } = fakeStorage();
    const pending = createPendingInvitation(storage);
    void pending.save('abc123');
    await pending.clear();
    expect(await pending.take()).toBeNull();
  });

  test('a malformed token is not saved', async () => {
    const { storage, data } = fakeStorage();
    const pending = createPendingInvitation(storage);
    await pending.save('');
    await pending.save('x'.repeat(513));
    expect(data.size).toBe(0);
    expect(await pending.take()).toBeNull();
  });

  test('a malformed stored value is dropped', async () => {
    const { storage, data } = fakeStorage({ [PENDING_INVITE_KEY]: 'x'.repeat(600) });
    const pending = createPendingInvitation(storage);
    expect(await pending.take()).toBeNull();
    expect(data.has(PENDING_INVITE_KEY)).toBe(false);
  });

  test('a failing keychain still hands the in-memory token over once and never throws', async () => {
    const pending = createPendingInvitation(failing);
    await pending.save('abc123');
    expect(await pending.take()).toBe('abc123');
    expect(await pending.take()).toBeNull();
    await expect(pending.clear()).resolves.toBeUndefined();
  });
});

test('a failing delete does not let take hand the token out twice', async () => {
  const { storage } = fakeStorage();
  const pending = createPendingInvitation({
    ...storage,
    deleteItemAsync: () => Promise.reject(new Error('keychain')),
  });
  await pending.save('abc123');
  expect(await pending.take()).toBe('abc123');
  expect(await pending.take()).toBeNull();
  await pending.save('abc123');
  expect(await pending.take()).toBe('abc123');
});

describe('parseInviteToken', () => {
  test.each([
    ['abc123', 'abc123'],
    [undefined, null],
    ['', null],
    [['a', 'b'], null],
    [42, null],
    ['y'.repeat(513), null],
  ])('%j', (input, expected) => {
    expect(parseInviteToken(input)).toBe(expected);
  });
});
