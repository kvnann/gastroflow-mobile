import { describe, expect, it } from 'vitest';
import type { QueuedEvent } from './event-queue';
import { memorySqlite } from './memory-sqlite';
import { createSqliteQueueStorage } from './sqlite-queue-storage';

const event = (n: number, over: Partial<QueuedEvent> = {}): QueuedEvent => ({
  id: `0196a000-0000-7000-8000-${String(n).padStart(12, '0')}`,
  type: 'start',
  occurredAt: '2027-01-12T08:00:00.000Z',
  offline: true,
  auth: { kind: 'pin', clockCode: 1001, pin: '7391' },
  attempts: 0,
  nextAttemptAt: '2027-01-12T08:00:00.000Z',
  createdAt: '2027-01-12T08:00:00.000Z',
  ...over,
});

describe('sqlite queue storage', () => {
  it('round-trips an offline event with its PIN until it is removed', async () => {
    const storage = createSqliteQueueStorage(memorySqlite());
    await storage.put(event(1));
    const [row] = await storage.due(new Date('2027-01-12T08:00:00.000Z'), 10);
    expect(row).toEqual(event(1));
    await storage.remove([event(1).id]);
    expect(await storage.count()).toBe(0);
  });

  it('orders by creation time, then insertion, and honours the due time and limit', async () => {
    const storage = createSqliteQueueStorage(memorySqlite());
    await storage.put(event(2));
    await storage.put(event(1));
    await storage.put(event(3, { createdAt: '2027-01-12T07:00:00.000Z' }));
    await storage.put(event(4, { nextAttemptAt: '2027-01-12T09:00:00.000Z' }));
    const due = await storage.due(new Date('2027-01-12T08:30:00.000Z'), 2);
    expect(due.map((e) => e.id)).toEqual([event(3).id, event(2).id]);
  });

  it('ignores a second put of the same id and reschedules', async () => {
    const storage = createSqliteQueueStorage(memorySqlite());
    await storage.put(event(1));
    await storage.put(event(1, { type: 'end' }));
    await storage.reschedule(event(1).id, new Date('2027-01-12T09:00:00.000Z'), 2);
    expect(await storage.count()).toBe(1);
    const [row] = await storage.due(new Date('2027-01-12T10:00:00.000Z'), 10);
    expect(row).toMatchObject({
      type: 'start',
      attempts: 2,
      nextAttemptAt: '2027-01-12T09:00:00.000Z',
    });
  });

  it('drops a row it cannot read instead of blocking the batch', async () => {
    const db = memorySqlite();
    await db.runAsync(
      "INSERT INTO kiosk_queue VALUES ('bad', 'start', '2027-01-12T08:00:00.000Z', 0, 'nope', 0, '2027-01-12T08:00:00.000Z', '2027-01-12T08:00:00.000Z')",
      [],
    );
    const storage = createSqliteQueueStorage(db);
    await storage.put(event(1));
    const due = await storage.due(new Date('2027-01-12T08:00:00.000Z'), 10);
    expect(due.map((e) => e.id)).toEqual([event(1).id]);
    expect(await storage.count()).toBe(1);
  });

  it('sends a row scheduled by a clock that ran a day ahead', () => {
    return (async () => {
      const storage = createSqliteQueueStorage(memorySqlite());
      // Queued while the tablet clock was a day ahead, then the clock was corrected.
      await storage.put(
        event(1, {
          createdAt: '2027-01-13T08:00:00.000Z',
          nextAttemptAt: '2027-01-13T08:00:00.000Z',
        }),
      );
      const due = await storage.due(new Date('2027-01-12T08:00:00.000Z'), 10);
      expect(due.map((e) => e.id)).toEqual([event(1).id]);
    })();
  });

  it('still waits for a normal backoff', async () => {
    const storage = createSqliteQueueStorage(memorySqlite());
    await storage.put(event(1, { nextAttemptAt: '2027-01-12T08:05:00.000Z' }));
    expect(await storage.due(new Date('2027-01-12T08:00:00.000Z'), 10)).toHaveLength(0);
  });

  it('releases every row for an immediate try', async () => {
    const storage = createSqliteQueueStorage(memorySqlite());
    await storage.put(event(1, { nextAttemptAt: '2027-01-12T08:05:00.000Z', attempts: 2 }));
    await storage.releaseAll(new Date('2027-01-12T08:00:00.000Z'));
    expect(await storage.due(new Date('2027-01-12T08:00:00.000Z'), 10)).toHaveLength(1);
  });

  it('does not count a row that failed for about a day', async () => {
    const storage = createSqliteQueueStorage(memorySqlite());
    await storage.put(event(1));
    await storage.put(event(2, { attempts: 288 }));
    expect(await storage.count()).toBe(1);
    expect(await storage.countAll()).toBe(2);
  });
});
