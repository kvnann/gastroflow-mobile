import { describe, expect, it } from 'vitest';
import {
  PUSH_RELEASE_KEY,
  createPushRegistration,
  type PushRegistrationDeps,
} from './push-registration';

const TOKEN = 'ExponentPushToken[abc123]';

function fakes(over: Partial<PushRegistrationDeps> = {}) {
  const store = new Map<string, string>();
  const calls: { op: string; body: unknown }[] = [];
  let permission: 'granted' | 'denied' | 'undetermined' = 'undetermined';
  const deps: PushRegistrationDeps = {
    isDevice: true,
    platform: 'ios',
    projectId: 'project-1',
    storage: {
      getItemAsync: (key) => Promise.resolve(store.get(key) ?? null),
      setItemAsync: (key, value) => {
        store.set(key, value);
        return Promise.resolve();
      },
      deleteItemAsync: (key) => {
        store.delete(key);
        return Promise.resolve();
      },
    },
    permissions: {
      get: () => Promise.resolve(permission),
      request: () => {
        permission = 'granted';
        return Promise.resolve(permission);
      },
    },
    getToken: () => Promise.resolve(TOKEN),
    api: {
      register: (body) => {
        calls.push({ op: 'register', body });
        return Promise.resolve();
      },
      unregister: (body) => {
        calls.push({ op: 'unregister', body });
        return Promise.resolve();
      },
    },
    ...over,
  };
  return { deps, calls, store, setPermission: (p: typeof permission) => (permission = p) };
}

describe('pushRegistration', () => {
  it('prompts once per user', async () => {
    const r = createPushRegistration(fakes().deps);
    expect(await r.shouldPrompt('u1')).toBe(true);
    await r.markPrompted('u1');
    expect(await r.shouldPrompt('u1')).toBe(false);
    expect(await r.shouldPrompt('u2')).toBe(true);
  });

  it('is unavailable on a simulator and makes no API call', async () => {
    const f = fakes({ isDevice: false });
    expect(await createPushRegistration(f.deps).register()).toBe('unavailable');
    expect(f.calls).toEqual([]);
  });

  it('is unavailable without an EAS project id', async () => {
    const f = fakes({ projectId: undefined });
    expect(await createPushRegistration(f.deps).register()).toBe('unavailable');
    expect(f.calls).toEqual([]);
  });

  it('reports unavailable status on a simulator', async () => {
    expect(await createPushRegistration(fakes({ isDevice: false }).deps).status()).toBe(
      'unavailable',
    );
  });

  it('asks for permission and registers the token', async () => {
    const f = fakes();
    expect(await createPushRegistration(f.deps).register()).toBe('registered');
    expect(f.calls).toEqual([{ op: 'register', body: { token: TOKEN, platform: 'ios' } }]);
  });

  it('does not ask when told not to, and reports a missing permission', async () => {
    const f = fakes();
    expect(await createPushRegistration(f.deps).register({ ask: false })).toBe('denied');
    expect(f.calls).toEqual([]);
  });

  it('reports a refused permission without registering', async () => {
    const f = fakes({
      permissions: {
        get: () => Promise.resolve('denied'),
        request: () => Promise.resolve('denied'),
      },
    });
    expect(await createPushRegistration(f.deps).register()).toBe('denied');
    expect(f.calls).toEqual([]);
  });

  it('marks the stored token for release without calling the server', async () => {
    const f = fakes();
    const r = createPushRegistration(f.deps);
    await r.register();
    const before = f.calls.length;
    await r.markForRelease();
    expect(f.store.get(PUSH_RELEASE_KEY)).toBe(TOKEN);
    expect(f.store.has('gf.pushToken')).toBe(false);
    expect(f.calls).toHaveLength(before);
  });

  it('unregisters the stored token and forgets it', async () => {
    const f = fakes();
    const r = createPushRegistration(f.deps);
    await r.register();
    await r.unregister();
    expect(f.calls.at(-1)).toEqual({ op: 'unregister', body: { token: TOKEN } });
    await r.unregister();
    expect(f.calls.filter((c) => c.op === 'unregister')).toHaveLength(1);
  });

  it('does not let an unregister failure block logout', async () => {
    const f = fakes();
    const failing = createPushRegistration({
      ...f.deps,
      api: {
        register: (body) => f.deps.api.register(body),
        unregister: () => Promise.reject(new Error('offline')),
      },
    });
    await failing.register();
    await expect(failing.unregister()).resolves.toBeUndefined();
  });

  it('does nothing when no token was registered', async () => {
    const f = fakes();
    await createPushRegistration(f.deps).unregister();
    expect(f.calls).toEqual([]);
  });

  describe('stale tokens', () => {
    const failing = (f: ReturnType<typeof fakes>, fail: { on: boolean }) => ({
      ...f.deps,
      api: {
        register: (body: { token: string; platform: 'ios' | 'android' }) =>
          f.deps.api.register(body),
        unregister: (body: { token: string }) =>
          fail.on ? Promise.reject(new Error('offline')) : f.deps.api.unregister(body),
      },
    });

    it('keeps a token whose unregistration failed as pending', async () => {
      const f = fakes();
      const fail = { on: true };
      const r = createPushRegistration(failing(f, fail));
      await r.register();
      await r.unregister();
      expect(f.store.get(PUSH_RELEASE_KEY)).toBe(TOKEN);
      expect(f.store.has('gf.pushToken')).toBe(false);
    });

    it('keeps a token whose unregistration timed out as pending', async () => {
      const f = fakes();
      const r = createPushRegistration({
        ...f.deps,
        api: {
          register: (body) => f.deps.api.register(body),
          unregister: () => new Promise(() => undefined),
        },
      });
      await r.register();
      await r.unregister({ timeoutMs: 5 });
      expect(f.store.get(PUSH_RELEASE_KEY)).toBe(TOKEN);
    });

    it('registers the pending token to the next user who allows push', async () => {
      const f = fakes();
      const fail = { on: true };
      const r = createPushRegistration(failing(f, fail));
      await r.register();
      await r.unregister();
      f.calls.length = 0;
      fail.on = false;
      await r.releasePending({ keep: true });
      expect(f.calls).toEqual([{ op: 'register', body: { token: TOKEN, platform: 'ios' } }]);
      expect(f.store.has(PUSH_RELEASE_KEY)).toBe(false);
      expect(f.store.get('gf.pushToken')).toBe(TOKEN);
    });

    it('removes the pending token again for a user without push', async () => {
      const f = fakes();
      const fail = { on: true };
      const r = createPushRegistration(failing(f, fail));
      await r.register();
      await r.unregister();
      f.calls.length = 0;
      fail.on = false;
      await r.releasePending({ keep: false });
      expect(f.calls.map((c) => c.op)).toEqual(['register', 'unregister']);
      expect(f.store.has(PUSH_RELEASE_KEY)).toBe(false);
    });

    it('keeps the marker when releasing fails, and does nothing without one', async () => {
      const f = fakes();
      await createPushRegistration(f.deps).releasePending({ keep: true });
      expect(f.calls).toEqual([]);
      f.store.set(PUSH_RELEASE_KEY, TOKEN);
      const broken = createPushRegistration({
        ...f.deps,
        api: {
          register: () => Promise.reject(new Error('offline')),
          unregister: (body) => f.deps.api.unregister(body),
        },
      });
      await broken.releasePending({ keep: false });
      expect(f.store.get(PUSH_RELEASE_KEY)).toBe(TOKEN);
    });
  });
});
