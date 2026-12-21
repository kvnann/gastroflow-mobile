import { kioskEventAuthSchema } from '@kvnann/gastroflow-contracts';
import type { QueuedEvent, QueueStorage } from './event-queue';
import { FUTURE_ROW_GRACE_SECONDS, MAX_ATTEMPTS } from './kiosk-constants';

export type SqlValue = string | number | null;

/** The part of expo-sqlite's database the kiosk uses; tests back it with `node:sqlite`. */
export interface SqlDb {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, params: SqlValue[]): Promise<unknown>;
  getAllAsync<T>(source: string, params: SqlValue[]): Promise<T[]>;
  getFirstAsync<T>(source: string, params: SqlValue[]): Promise<T | null>;
}

/**
 * `secure_delete` zeroes freed pages, so an acknowledged event's PIN does not linger in the
 * file after its row is deleted.
 */
export const kioskSchemaSql = `
PRAGMA secure_delete = ON;
CREATE TABLE IF NOT EXISTS kiosk_queue (
  id text primary key,
  type text not null,
  occurred_at text not null,
  offline integer not null,
  auth text not null,
  attempts integer not null,
  next_attempt_at text not null,
  created_at text not null
);
CREATE TABLE IF NOT EXISTS kiosk_roster (
  clock_code integer primary key,
  first_name text not null,
  state text not null,
  updated_at text not null
);
`;

interface Row {
  id: string;
  type: QueuedEvent['type'];
  occurred_at: string;
  offline: number;
  auth: string;
  attempts: number;
  next_attempt_at: string;
  created_at: string;
}

function parseAuth(raw: string): QueuedEvent['auth'] | null {
  try {
    const parsed = kioskEventAuthSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function createSqliteQueueStorage(db: SqlDb): QueueStorage {
  return {
    async due(now, limit) {
      const rows = await db.getAllAsync<Row>(
        // rowid breaks ties between events made in the same millisecond. A row scheduled further
        // ahead than any backoff was written by a clock that has since been corrected: it is due.
        `SELECT * FROM kiosk_queue WHERE next_attempt_at <= ? OR next_attempt_at > ?
         ORDER BY created_at, rowid LIMIT ?`,
        [
          now.toISOString(),
          new Date(now.getTime() + FUTURE_ROW_GRACE_SECONDS * 1000).toISOString(),
          limit,
        ],
      );
      const events: QueuedEvent[] = [];
      const corrupt: string[] = [];
      for (const row of rows) {
        const auth = parseAuth(row.auth);
        if (auth === null) {
          corrupt.push(row.id);
          continue;
        }
        events.push({
          id: row.id,
          type: row.type,
          occurredAt: row.occurred_at,
          offline: row.offline === 1,
          auth,
          attempts: row.attempts,
          nextAttemptAt: row.next_attempt_at,
          createdAt: row.created_at,
        });
      }
      // shortcut: an unreadable row can never be sent and would block the batch; it is dropped.
      for (const id of corrupt) await db.runAsync('DELETE FROM kiosk_queue WHERE id = ?', [id]);
      return events;
    },
    async put(event) {
      await db.runAsync(
        `INSERT OR IGNORE INTO kiosk_queue
           (id, type, occurred_at, offline, auth, attempts, next_attempt_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          event.id,
          event.type,
          event.occurredAt,
          event.offline ? 1 : 0,
          JSON.stringify(event.auth),
          event.attempts,
          event.nextAttemptAt,
          event.createdAt,
        ],
      );
    },
    async remove(ids) {
      for (const id of ids) await db.runAsync('DELETE FROM kiosk_queue WHERE id = ?', [id]);
    },
    async reschedule(id, nextAttemptAt, attempts) {
      await db.runAsync('UPDATE kiosk_queue SET next_attempt_at = ?, attempts = ? WHERE id = ?', [
        nextAttemptAt.toISOString(),
        attempts,
        id,
      ]);
    },
    async count() {
      const row = await db.getFirstAsync<{ n: number }>(
        'SELECT count(*) AS n FROM kiosk_queue WHERE attempts < ?',
        [MAX_ATTEMPTS],
      );
      return row?.n ?? 0;
    },
    async countAll() {
      const row = await db.getFirstAsync<{ n: number }>(
        'SELECT count(*) AS n FROM kiosk_queue',
        [],
      );
      return row?.n ?? 0;
    },
    async releaseAll(now) {
      await db.runAsync('UPDATE kiosk_queue SET next_attempt_at = ?', [now.toISOString()]);
    },
  };
}
