import { createApiClient, createMemoryTokenStore, endpoints } from '@kvnann/gastroflow-contracts';
import { describe, expect, it } from 'vitest';
import { createKioskApi } from './kiosk-api';

const worker = {
  memberId: '0196a000-0000-7000-8000-000000000001',
  firstName: 'Lena',
  state: 'out',
  since: null,
  allowed: ['start'],
  todayShifts: [],
  ticket: 'ticket',
  ticketExpiresAt: '2027-01-01T10:05:00.000Z',
};

function fakeFetch(): { fn: typeof fetch; calls: { url: string; headers: Headers }[] } {
  const calls: { url: string; headers: Headers }[] = [];
  const fn: typeof fetch = (input, init) => {
    calls.push({ url: urlOf(input), headers: new Headers(init?.headers) });
    const body = urlOf(input).includes('/v1/kiosk/verify') ? worker : { id: 'x' };
    return Promise.resolve(Response.json(body));
  };
  return { fn, calls };
}

const urlOf = (input: Parameters<typeof fetch>[0]): string =>
  typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;

describe('device token isolation', () => {
  it('sends the device token on kiosk calls only through the kiosk client', async () => {
    const { fn, calls } = fakeFetch();
    const kiosk = createKioskApi({
      baseUrl: 'http://api.test',
      fetchFn: fn,
      deviceToken: () => 'dev-token',
    });
    await kiosk.call(endpoints.kiosk.verify, { body: { clockCode: 1001, pin: '7391' } });
    expect(calls[0]?.headers.get('authorization')).toBe('Device dev-token');
  });

  it('never gives the device token to the worker client', async () => {
    const { fn, calls } = fakeFetch();
    const store = createMemoryTokenStore();
    await store.setTokens({ accessToken: 'user-access' });
    const workerApi = createApiClient({
      baseUrl: 'http://api.test',
      clientKind: 'mobile',
      tokenStore: store,
      fetchFn: fn,
    });
    await workerApi.call(endpoints.me.get).catch(() => undefined);
    expect(calls[0]?.headers.get('authorization')).toBe('Bearer user-access');
    expect(calls.some((c) => c.headers.get('authorization')?.startsWith('Device'))).toBe(false);
  });

  it('sends no user token on the kiosk client even when the token source is empty', async () => {
    const { fn, calls } = fakeFetch();
    const kiosk = createKioskApi({
      baseUrl: 'http://api.test',
      fetchFn: fn,
      deviceToken: () => null,
    });
    await kiosk.call(endpoints.kiosk.device).catch(() => undefined);
    expect(calls[0]?.headers.get('authorization')).toBeNull();
  });

  it('surfaces a revoked device as an error without trying a session refresh', async () => {
    const calls: string[] = [];
    const fn: typeof fetch = (input) => {
      calls.push(urlOf(input));
      return Promise.resolve(
        Response.json(
          { code: 'KIOSK_DEVICE_REVOKED', message: 'revoked', requestId: 'r' },
          { status: 401 },
        ),
      );
    };
    const kiosk = createKioskApi({
      baseUrl: 'http://api.test',
      fetchFn: fn,
      deviceToken: () => 't',
    });
    await expect(kiosk.call(endpoints.kiosk.device)).rejects.toMatchObject({
      code: 'KIOSK_DEVICE_REVOKED',
    });
    expect(calls).toHaveLength(1);
  });
});
