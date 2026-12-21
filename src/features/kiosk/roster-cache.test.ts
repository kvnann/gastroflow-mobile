import { describe, expect, it } from 'vitest';
import { memorySqlite } from './memory-sqlite';
import { createRosterCache } from './roster-cache';

const members = [
  { clockCode: 1001, firstName: 'Lena', state: 'out' as const },
  { clockCode: 1002, firstName: 'Tom', state: 'paused' as const },
];

describe('roster cache', () => {
  it('finds a worker by clock code and replaces the whole roster on refresh', async () => {
    const cache = createRosterCache(memorySqlite());
    await cache.replace(members);
    expect(await cache.get(1001)).toEqual({ clockCode: 1001, firstName: 'Lena', state: 'out' });
    await cache.replace([{ clockCode: 1003, firstName: 'Sara', state: 'working' }]);
    expect(await cache.get(1001)).toBeNull();
    expect(await cache.get(1003)).toMatchObject({ firstName: 'Sara' });
  });

  it('applies server states: Lena starts working', async () => {
    const cache = createRosterCache(memorySqlite());
    await cache.replace(members);
    await cache.applyStates([
      { clockCode: 1001, state: 'working' },
      { clockCode: 9999, state: 'working' },
    ]);
    expect((await cache.get(1001))?.state).toBe('working');
    expect((await cache.get(1002))?.state).toBe('paused');
    expect(await cache.get(9999)).toBeNull();
  });

  it('is empty after clear', async () => {
    const cache = createRosterCache(memorySqlite());
    await cache.replace(members);
    await cache.clear();
    expect(await cache.get(1001)).toBeNull();
  });
});
