import {
  ApiError,
  type KioskEvent,
  type KioskEventBatch,
  type KioskEventBatchResult,
} from '@kvnann/gastroflow-contracts';
import { BACKOFF_STEPS_SECONDS, BATCH_SIZE } from './kiosk-constants';

/**
 * A clock event waiting for the server. A `pin` auth keeps the PIN in the row until the server
 * answered for good (accepted, duplicate or rejected); nothing else on the tablet stores a PIN.
 */
export type QueuedEvent = KioskEvent & {
  attempts: number;
  nextAttemptAt: string;
  createdAt: string;
};

export interface QueueStorage {
  /** Events whose next attempt is due, oldest first. */
  due(now: Date, limit: number): Promise<QueuedEvent[]>;
  /** Adds an event; an id that is already queued is left untouched. */
  put(event: QueuedEvent): Promise<void>;
  remove(ids: string[]): Promise<void>;
  reschedule(id: string, nextAttemptAt: Date, attempts: number): Promise<void>;
  count(): Promise<number>;
}

export interface SyncOutcome {
  status: 'idle' | 'synced' | 'offline' | 'revoked';
  /** Events the server answered for in this call. */
  sent: number;
  remaining: number;
  workers: KioskEventBatchResult['workers'];
  serverTime: string | null;
}

/** Seconds to wait after the nth failed attempt: 5, 15, 60, then every 5 minutes. */
export function backoffSeconds(attempts: number): number {
  const last = BACKOFF_STEPS_SECONDS.length - 1;
  return BACKOFF_STEPS_SECONDS[Math.min(Math.max(attempts, 1) - 1, last)] ?? 300;
}

function bare(event: QueuedEvent): KioskEvent {
  return {
    id: event.id,
    type: event.type,
    occurredAt: event.occurredAt,
    offline: event.offline,
    auth: event.auth,
  };
}

/**
 * Sends everything that is due, batch by batch, oldest first. An event leaves the queue only on
 * an answer that settles it. A failed call (network, 5xx, suspended business) keeps the batch and
 * schedules it with backoff; a resend carries the same ids, so the server answers `duplicate`
 * when the first call had succeeded and only the response was lost.
 */
export async function syncQueue(input: {
  storage: QueueStorage;
  send: (batch: KioskEventBatch) => Promise<KioskEventBatchResult>;
  now: () => Date;
}): Promise<SyncOutcome> {
  const { storage, send, now } = input;
  let sent = 0;
  let status: SyncOutcome['status'] = 'idle';
  let workers: KioskEventBatchResult['workers'] = [];
  let serverTime: string | null = null;

  for (;;) {
    const batch = await storage.due(now(), BATCH_SIZE);
    if (batch.length === 0) break;
    let answer: KioskEventBatchResult;
    try {
      answer = await send({ sentAt: now().toISOString(), events: batch.map(bare) });
    } catch (error) {
      if (error instanceof ApiError && error.code === 'KIOSK_DEVICE_REVOKED') {
        return { status: 'revoked', sent, remaining: await storage.count(), workers, serverTime };
      }
      for (const queued of batch) {
        const attempts = queued.attempts + 1;
        await storage.reschedule(
          queued.id,
          new Date(now().getTime() + backoffSeconds(attempts) * 1000),
          attempts,
        );
      }
      return { status: 'offline', sent, remaining: await storage.count(), workers, serverTime };
    }

    const results = new Map(answer.results.map((r) => [r.id, r]));
    const settled: string[] = [];
    for (const queued of batch) {
      const result = results.get(queued.id);
      if (
        result?.status === 'accepted' ||
        result?.status === 'duplicate' ||
        result?.status === 'rejected'
      ) {
        settled.push(queued.id);
      } else {
        // `retry`, or no answer for this id: not stored, keep it.
        const attempts = queued.attempts + 1;
        const wait = result?.retryAfterSeconds ?? backoffSeconds(attempts);
        await storage.reschedule(
          queued.id,
          new Date(now().getTime() + Math.max(1, wait) * 1000),
          attempts,
        );
      }
    }
    await storage.remove(settled);
    sent += settled.length;
    status = 'synced';
    workers = answer.workers;
    serverTime = answer.serverTime;
  }
  return { status, sent, remaining: await storage.count(), workers, serverTime };
}
