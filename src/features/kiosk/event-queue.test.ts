import {
  ApiError,
  type KioskEvent,
  type KioskEventBatch,
  type KioskEventBatchResult,
} from '@kvnann/gastroflow-contracts';
import { describe, expect, it } from 'vitest';
import { BACKOFF_STEPS_SECONDS } from './kiosk-constants';
import { backoffSeconds, syncQueue, type QueuedEvent, type QueueStorage } from './event-queue';

function memoryStorage(): QueueStorage & { rows: Map<string, QueuedEvent> } {
  const rows = new Map<string, QueuedEvent>();
  return {
    rows,
    due: (now, limit) =>
      Promise.resolve(
        [...rows.values()]
          .filter((r) => Date.parse(r.nextAttemptAt) <= now.getTime())
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
          .slice(0, limit),
      ),
    put: (event) => {
      if (!rows.has(event.id)) rows.set(event.id, event);
      return Promise.resolve();
    },
    remove: (ids) => {
      for (const id of ids) rows.delete(id);
      return Promise.resolve();
    },
    reschedule: (id, nextAttemptAt, attempts) => {
      const row = rows.get(id);
      if (row) rows.set(id, { ...row, nextAttemptAt: nextAttemptAt.toISOString(), attempts });
      return Promise.resolve();
    },
    count: () => Promise.resolve(rows.size),
    countAll: () => Promise.resolve(rows.size),
    releaseAll: (now) => {
      for (const [id, row] of rows) rows.set(id, { ...row, nextAttemptAt: now.toISOString() });
      return Promise.resolve();
    },
  };
}

function event(n: number, over: Partial<QueuedEvent> = {}): QueuedEvent {
  const id = `0196a000-0000-7000-8000-${String(n).padStart(12, '0')}`;
  const createdAt = new Date(Date.UTC(2027, 0, 12, 8, 0, 0, n)).toISOString();
  return {
    id,
    type: 'start',
    occurredAt: createdAt,
    offline: true,
    auth: { kind: 'pin', clockCode: 1001, pin: '7391' },
    attempts: 0,
    nextAttemptAt: createdAt,
    createdAt,
    ...over,
  };
}

const T0 = new Date('2027-01-12T09:00:00.000Z');
const answer = (
  results: KioskEventBatchResult['results'],
  workers: KioskEventBatchResult['workers'] = [],
): KioskEventBatchResult => ({ results, serverTime: '2027-01-12T09:00:01.000Z', workers });
const ok = (id: string, status: 'accepted' | 'duplicate' = 'accepted') => ({
  id,
  status,
  code: null,
  retryAfterSeconds: null,
});

/** Server that stores ids and answers duplicate for ids it has seen; can lose the response once. */
function fakeServer(): {
  stored: Set<string>;
  sent: string[][];
  loseNext: () => void;
  send: (batch: KioskEventBatch) => Promise<KioskEventBatchResult>;
} {
  const stored = new Set<string>();
  const sent: string[][] = [];
  let lose = false;
  return {
    stored,
    sent,
    loseNext: () => {
      lose = true;
    },
    send: (batch) => {
      sent.push(batch.events.map((e: KioskEvent) => e.id));
      const results = batch.events.map((e) => {
        const seen = stored.has(e.id);
        stored.add(e.id);
        return ok(e.id, seen ? 'duplicate' : 'accepted');
      });
      if (lose) {
        lose = false;
        return Promise.reject(new ApiError(0, 'NETWORK_ERROR'));
      }
      return Promise.resolve(answer(results));
    },
  };
}

describe('syncQueue', () => {
  it('survives a lost response: the resend is a duplicate and nothing is sent a third time', async () => {
    const storage = memoryStorage();
    for (const n of [1, 2, 3]) await storage.put(event(n));
    const server = fakeServer();
    server.loseNext();

    const first = await syncQueue({ storage, send: server.send, now: () => T0 });
    expect(first.status).toBe('offline');
    expect(first.remaining).toBe(3);
    expect(server.stored.size).toBe(3);

    // Before the first backoff step has passed nothing is due.
    const early = await syncQueue({
      storage,
      send: server.send,
      now: () => new Date(T0.getTime() + 4_000),
    });
    expect(early.status).toBe('idle');
    expect(server.sent).toHaveLength(1);

    const later = new Date(T0.getTime() + 5_000);
    const second = await syncQueue({ storage, send: server.send, now: () => later });
    expect(second.status).toBe('synced');
    expect(second.remaining).toBe(0);
    expect(server.sent[1]).toEqual(server.sent[0]);

    await syncQueue({ storage, send: server.send, now: () => new Date(later.getTime() + 600_000) });
    expect(server.sent).toHaveLength(2);
  });

  it('sends oldest first and at most 200 per batch', async () => {
    const storage = memoryStorage();
    for (let n = 250; n >= 1; n -= 1) await storage.put(event(n));
    const server = fakeServer();
    const result = await syncQueue({ storage, send: server.send, now: () => T0 });
    expect(server.sent.map((batch) => batch.length)).toEqual([200, 50]);
    expect(server.sent[0]?.[0]).toBe(event(1).id);
    expect(server.sent[1]?.[0]).toBe(event(201).id);
    expect(result.sent).toBe(250);
    expect(result.remaining).toBe(0);
  });

  it('sends the tablet time of sending and never the queue bookkeeping', async () => {
    const storage = memoryStorage();
    await storage.put(event(1));
    let seen: KioskEventBatch | undefined;
    await syncQueue({
      storage,
      now: () => T0,
      send: (batch) => {
        seen = batch;
        return Promise.resolve(answer([ok(event(1).id)]));
      },
    });
    expect(seen?.sentAt).toBe(T0.toISOString());
    expect(Object.keys(seen?.events[0] ?? {}).sort()).toEqual([
      'auth',
      'id',
      'occurredAt',
      'offline',
      'type',
    ]);
  });

  it('keeps a retry answer and waits retryAfterSeconds', async () => {
    const storage = memoryStorage();
    await storage.put(event(1));
    await storage.put(event(2));
    const send = (): Promise<KioskEventBatchResult> =>
      Promise.resolve(
        answer([
          { id: event(1).id, status: 'retry', code: 'LOCKED', retryAfterSeconds: 120 },
          ok(event(2).id),
        ]),
      );
    const result = await syncQueue({ storage, send, now: () => T0 });
    expect(result.remaining).toBe(1);
    expect(result.sent).toBe(1);
    const kept = storage.rows.get(event(1).id);
    expect(kept?.nextAttemptAt).toBe(new Date(T0.getTime() + 120_000).toISOString());
    // The PIN stays in the row until the server has answered for good.
    expect(kept?.auth).toEqual({ kind: 'pin', clockCode: 1001, pin: '7391' });
  });

  it('drops a rejected event and still reports the others', async () => {
    const storage = memoryStorage();
    await storage.put(event(1));
    await storage.put(event(2));
    const send = (): Promise<KioskEventBatchResult> =>
      Promise.resolve(
        answer([
          {
            id: event(1).id,
            status: 'rejected',
            code: 'CREDENTIALS_INVALID',
            retryAfterSeconds: null,
          },
          ok(event(2).id),
        ]),
      );
    const result = await syncQueue({ storage, send, now: () => T0 });
    expect(result.remaining).toBe(0);
    expect(storage.rows.size).toBe(0);
  });

  it('stops on a revoked device and leaves the queue as it was', async () => {
    const storage = memoryStorage();
    await storage.put(event(1));
    const result = await syncQueue({
      storage,
      now: () => T0,
      send: () => Promise.reject(new ApiError(401, 'KIOSK_DEVICE_REVOKED')),
    });
    expect(result.status).toBe('revoked');
    expect(result.remaining).toBe(1);
    expect(storage.rows.get(event(1).id)).toEqual(event(1));
  });

  it('treats any other failure as offline and backs off', async () => {
    const storage = memoryStorage();
    await storage.put(event(1));
    const result = await syncQueue({
      storage,
      now: () => T0,
      send: () => Promise.reject(new ApiError(503, 'INTERNAL')),
    });
    expect(result.status).toBe('offline');
    expect(storage.rows.get(event(1).id)?.attempts).toBe(1);
  });

  it('reports the latest worker states and the server time', async () => {
    const storage = memoryStorage();
    await storage.put(event(1));
    const result = await syncQueue({
      storage,
      now: () => T0,
      send: () =>
        Promise.resolve(
          answer([ok(event(1).id)], [{ clockCode: 1001, state: 'working', since: null }]),
        ),
    });
    expect(result.workers).toEqual([{ clockCode: 1001, state: 'working', since: null }]);
    expect(result.serverTime).toBe('2027-01-12T09:00:01.000Z');
  });

  it('is idle on an empty queue without calling the server', async () => {
    const result = await syncQueue({
      storage: memoryStorage(),
      now: () => T0,
      send: () => Promise.reject(new Error('must not be called')),
    });
    expect(result).toMatchObject({ status: 'idle', sent: 0, remaining: 0, serverTime: null });
  });
});

describe('a batch the server refuses as a whole', () => {
  const refuse = (): ApiError => new ApiError(422, 'VALIDATION_FAILED');

  it('is resent one by one and only the event that is still refused is dropped', async () => {
    const storage = memoryStorage();
    for (const n of [1, 2, 3]) await storage.put(event(n));
    const sent: string[][] = [];
    const bad = event(2).id;
    const result = await syncQueue({
      storage,
      now: () => T0,
      send: (batch) => {
        sent.push(batch.events.map((e) => e.id));
        if (batch.events.some((e) => e.id === bad)) return Promise.reject(refuse());
        return Promise.resolve(answer(batch.events.map((e) => ok(e.id))));
      },
    });
    expect(sent).toEqual([[event(1).id, bad, event(3).id], [event(1).id], [bad], [event(3).id]]);
    expect(result).toMatchObject({ status: 'synced', sent: 2, dropped: 1, remaining: 0 });
    expect(storage.rows.size).toBe(0);
  });

  it('keeps everything when the single resend fails for another reason', async () => {
    const storage = memoryStorage();
    await storage.put(event(1));
    await storage.put(event(2));
    let calls = 0;
    const result = await syncQueue({
      storage,
      now: () => T0,
      send: () => {
        calls += 1;
        return Promise.reject(calls === 1 ? refuse() : new ApiError(0, 'NETWORK_ERROR'));
      },
    });
    expect(result).toMatchObject({ status: 'offline', dropped: 0, remaining: 2 });
  });
});

describe('backoffSeconds', () => {
  it('steps 5, 15, 60, 300 and then stays at 300', () => {
    expect([1, 2, 3, 4, 5, 9].map(backoffSeconds)).toEqual([5, 15, 60, 300, 300, 300]);
    expect(BACKOFF_STEPS_SECONDS).toEqual([5, 15, 60, 300]);
  });
});
