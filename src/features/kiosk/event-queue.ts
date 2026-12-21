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
  /** Rows that still count as waiting: those that have not failed for about a day. */
  count(): Promise<number>;
  countAll(): Promise<number>;
  /** Makes every row due now (used before a verify shows server state). */
  releaseAll(now: Date): Promise<void>;
}

export interface SyncOutcome {
  status: 'idle' | 'synced' | 'offline' | 'revoked';
  /** Events the server answered for in this call. */
  sent: number;
  /** Events the server refused again when sent alone; they were removed. */
  dropped: number;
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

const refusedAsWhole = (error: unknown): boolean =>
  error instanceof ApiError && (error.status === 400 || error.status === 422);

/**
 * Sends the batch; when the server refuses it as a whole (400/422) the events go out one by one,
 * and an event that is still refused alone is reported in `refused` (the caller removes it).
 * Nothing here logs an event: its auth may hold a PIN.
 */
async function sendSplit(
  batch: QueuedEvent[],
  sentAt: string,
  send: (batch: KioskEventBatch) => Promise<KioskEventBatchResult>,
): Promise<{ answer: KioskEventBatchResult; refused: string[] }> {
  try {
    return { answer: await send({ sentAt, events: batch.map(bare) }), refused: [] };
  } catch (error) {
    if (!refusedAsWhole(error)) throw error;
    const [only] = batch;
    if (batch.length === 1 && only) {
      return { answer: { results: [], serverTime: sentAt, workers: [] }, refused: [only.id] };
    }
    const merged: KioskEventBatchResult = { results: [], serverTime: sentAt, workers: [] };
    const refused: string[] = [];
    for (const queued of batch) {
      const one = await sendSplit([queued], sentAt, send);
      merged.results.push(...one.answer.results);
      if (one.answer.results.length > 0) {
        merged.serverTime = one.answer.serverTime;
        merged.workers = one.answer.workers;
      }
      refused.push(...one.refused);
    }
    return { answer: merged, refused };
  }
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
  let dropped = 0;
  let status: SyncOutcome['status'] = 'idle';
  let workers: KioskEventBatchResult['workers'] = [];
  let serverTime: string | null = null;

  for (;;) {
    const batch = await storage.due(now(), BATCH_SIZE);
    if (batch.length === 0) break;
    let answer: KioskEventBatchResult;
    let refused: string[];
    try {
      const split = await sendSplit(batch, now().toISOString(), send);
      answer = split.answer;
      refused = split.refused;
    } catch (error) {
      if (error instanceof ApiError && error.code === 'KIOSK_DEVICE_REVOKED') {
        return {
          status: 'revoked',
          sent,
          dropped,
          remaining: await storage.count(),
          workers,
          serverTime,
        };
      }
      for (const queued of batch) {
        const attempts = queued.attempts + 1;
        await storage.reschedule(
          queued.id,
          new Date(now().getTime() + backoffSeconds(attempts) * 1000),
          attempts,
        );
      }
      return {
        status: 'offline',
        sent,
        dropped,
        remaining: await storage.count(),
        workers,
        serverTime,
      };
    }

    dropped += refused.length;
    const results = new Map(answer.results.map((r) => [r.id, r]));
    const settled: string[] = [...refused];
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
    sent += settled.length - refused.length;
    status = 'synced';
    workers = answer.workers;
    serverTime = answer.serverTime;
  }
  return { status, sent, dropped, remaining: await storage.count(), workers, serverTime };
}
