import { ApiError } from '@kvnann/gastroflow-contracts';
import { describe, expect, it } from 'vitest';
import { needsQueueDecision, unpairTablet } from './unpair-flow';

const ctx = (storeId: string, businessId = 'b1') => ({ storeId, businessId });

describe('unpairTablet', () => {
  it('is done when the manager is accepted and nothing is waiting', async () => {
    expect(
      await unpairTablet({
        unpair: () => Promise.resolve(),
        pendingCount: () => Promise.resolve(0),
      }),
    ).toEqual({ kind: 'done' });
  });

  it('asks before discarding events that are still waiting, after the server accepted the manager', async () => {
    let called = false;
    const result = await unpairTablet({
      unpair: () => {
        called = true;
        return Promise.resolve();
      },
      pendingCount: () => Promise.resolve(3),
    });
    expect(called).toBe(true);
    expect(result).toEqual({ kind: 'discard', count: 3 });
  });

  it('counts a lost response as success: the retry finds the tablet revoked', async () => {
    const result = await unpairTablet({
      unpair: () => Promise.reject(new ApiError(401, 'KIOSK_DEVICE_REVOKED')),
      pendingCount: () => Promise.resolve(0),
    });
    expect(result).toEqual({ kind: 'done' });
  });

  it('passes every other failure on, so a wrong PIN does not unpair', async () => {
    await expect(
      unpairTablet({
        unpair: () => Promise.reject(new ApiError(422, 'KIOSK_CREDENTIALS_INVALID')),
        pendingCount: () => Promise.resolve(0),
      }),
    ).rejects.toMatchObject({ code: 'KIOSK_CREDENTIALS_INVALID' });
  });
});

describe('needsQueueDecision', () => {
  it('is true only when events of another store are waiting', () => {
    expect(needsQueueDecision(ctx('s1'), ctx('s2'), 2)).toBe(true);
    expect(needsQueueDecision(ctx('s1', 'b1'), ctx('s1', 'b2'), 1)).toBe(true);
    expect(needsQueueDecision(ctx('s1'), ctx('s1'), 2)).toBe(false);
    expect(needsQueueDecision(ctx('s1'), ctx('s2'), 0)).toBe(false);
    expect(needsQueueDecision(null, ctx('s2'), 5)).toBe(false);
  });
});
