import { describe, expect, it, vi } from 'vitest';
import { withFreshInstallWipe, type InstallMarker } from './fresh-install-wipe';
import type { KeyValueStorage } from './secure-token-store';

function setup(markerPresent: boolean, overrides: Partial<InstallMarker> = {}) {
  const data = new Map<string, string>([['gf.refreshToken', 'stale']]);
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
  let present = markerPresent;
  const marker: InstallMarker = {
    exists: () => present,
    create: () => {
      present = true;
    },
    ...overrides,
  };
  return { data, wrapped: withFreshInstallWipe(storage, marker, ['gf.refreshToken']), marker };
}

describe('withFreshInstallWipe', () => {
  it('wipes keys left over from a previous install before the first read', async () => {
    const { wrapped, marker } = setup(false);
    expect(await wrapped.getItemAsync('gf.refreshToken')).toBeNull();
    expect(await marker.exists()).toBe(true);
  });

  it('keeps keys when the marker already exists', async () => {
    const { wrapped } = setup(true);
    expect(await wrapped.getItemAsync('gf.refreshToken')).toBe('stale');
  });

  it('wipes only once, so later writes survive', async () => {
    const { wrapped } = setup(false);
    await wrapped.getItemAsync('gf.refreshToken');
    await wrapped.setItemAsync('gf.refreshToken', 'fresh');
    expect(await wrapped.getItemAsync('gf.refreshToken')).toBe('fresh');
  });

  it('wipes before a first write, not after it', async () => {
    const { wrapped } = setup(false);
    await wrapped.setItemAsync('gf.refreshToken', 'fresh');
    expect(await wrapped.getItemAsync('gf.refreshToken')).toBe('fresh');
  });

  it('keeps keys when the marker cannot be written', async () => {
    const { wrapped } = setup(false, {
      create: () => {
        throw new Error('disk full');
      },
    });
    expect(await wrapped.getItemAsync('gf.refreshToken')).toBe('stale');
  });

  it('keeps keys when the marker cannot be read', async () => {
    const create = vi.fn();
    const { wrapped } = setup(false, {
      exists: () => Promise.reject(new Error('io')),
      create,
    });
    expect(await wrapped.getItemAsync('gf.refreshToken')).toBe('stale');
    expect(create).not.toHaveBeenCalled();
  });
});
