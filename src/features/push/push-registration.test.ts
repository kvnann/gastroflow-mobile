import { describe, expect, it } from 'vitest';
import { createPushRegistration, type PushRegistrationDeps } from './push-registration';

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
});
