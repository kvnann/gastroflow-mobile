import { describe, expect, it } from 'vitest';
import { appLinkHref, parseAppLink } from './app-link';
import { createPendingLink } from './pending-link';

const B = '0196a000-0000-7000-8000-000000000001';
const S = '0196a000-0000-7000-8000-000000000002';
const X = '0196a000-0000-7000-8000-000000000003';

describe('parseAppLink', () => {
  it('reads shift, plan, claims and inbox links', () => {
    expect(parseAppLink(`/shift/${X}?businessId=${B}&storeId=${S}`)).toEqual({
      pathname: '/shift/[shiftId]',
      params: { shiftId: X, businessId: B, storeId: S },
    });
    expect(parseAppLink('/plan?week=2026-12-14')).toEqual({
      pathname: '/plan',
      params: { week: '2026-12-14' },
    });
    expect(parseAppLink('/plan')).toEqual({ pathname: '/plan', params: {} });
    expect(parseAppLink('/claims')).toEqual({ pathname: '/claims' });
    expect(parseAppLink('/notifications')).toEqual({ pathname: '/notifications' });
  });

  it('refuses everything else', () => {
    expect(parseAppLink('/profile')).toBeNull();
    expect(parseAppLink('/set-pin')).toBeNull();
    expect(parseAppLink(`/shift/${X}`)).toBeNull();
    expect(parseAppLink(`/shift/nope?businessId=${B}&storeId=${S}`)).toBeNull();
  });

  it('round-trips through its href', () => {
    for (const href of [
      `/shift/${X}?businessId=${B}&storeId=${S}`,
      '/plan?week=2026-12-14',
      '/claims',
      '/vacation',
      '/availability',
      `/availability/${X}?businessId=${B}&storeId=${S}`,
    ]) {
      const route = parseAppLink(href);
      expect(route).not.toBeNull();
      if (route) expect(appLinkHref(route)).toBe(href);
    }
  });
});

describe('pendingLink', () => {
  function storage() {
    const map = new Map<string, string>();
    return {
      map,
      getItemAsync: (k: string) => Promise.resolve(map.get(k) ?? null),
      setItemAsync: (k: string, v: string) => Promise.resolve(void map.set(k, v)),
      deleteItemAsync: (k: string) => Promise.resolve(void map.delete(k)),
    };
  }

  it('keeps a link until taken, once', async () => {
    const s = storage();
    const link = createPendingLink(s);
    await link.save({ pathname: '/claims' });
    expect(await link.take('u1')).toEqual({ pathname: '/claims' });
    expect(await link.take('u1')).toBeNull();
  });

  it('survives a restart through storage', async () => {
    const s = storage();
    await createPendingLink(s).save({ pathname: '/plan', params: { week: '2026-12-14' } });
    expect(await createPendingLink(s).take('u1')).toEqual({
      pathname: '/plan',
      params: { week: '2026-12-14' },
    });
  });

  it('saves nothing while suppressed and forgets on clear', async () => {
    const s = storage();
    const link = createPendingLink(s);
    link.suppress(true);
    await link.save({ pathname: '/claims' });
    expect(await link.take('u1')).toBeNull();
    link.suppress(false);
    await link.save({ pathname: '/claims' });
    await link.clear();
    expect(await link.take('u1')).toBeNull();
  });
});
