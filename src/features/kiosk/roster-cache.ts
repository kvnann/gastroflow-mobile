import type { KioskRoster } from '@kvnann/gastroflow-contracts';
import type { ClockState } from '@kvnann/gastroflow-domain';
import type { SqlDb } from './sqlite-queue-storage';

export interface CachedMember {
  clockCode: number;
  firstName: string;
  state: ClockState;
}

export interface RosterCache {
  /** Swaps the whole roster for a fresh one from the server. */
  replace(members: KioskRoster['members']): Promise<void>;
  get(clockCode: number): Promise<CachedMember | null>;
  /** Updates the state of known members; unknown clock codes are ignored. */
  applyStates(workers: readonly { clockCode: number; state: ClockState }[]): Promise<void>;
  clear(): Promise<void>;
}

/**
 * Clock codes, first names and clock states of the store's workers, so the tablet can offer the
 * right actions offline. It holds no PIN, no PIN hash and no last name.
 */
export function createRosterCache(db: SqlDb, now: () => Date = () => new Date()): RosterCache {
  return {
    async replace(members) {
      const stamp = now().toISOString();
      // No transaction: expo-sqlite's does not isolate other calls, and a rollback must never
      // swallow a clock event queued meanwhile. Upsert first, then drop what the server no longer lists.
      for (const member of members) {
        await db.runAsync(
          `INSERT INTO kiosk_roster (clock_code, first_name, state, updated_at) VALUES (?, ?, ?, ?)
           ON CONFLICT (clock_code) DO UPDATE SET first_name = excluded.first_name,
             state = excluded.state, updated_at = excluded.updated_at`,
          [member.clockCode, member.firstName, member.state, stamp],
        );
      }
      const kept = members.map((member) => member.clockCode);
      await db.runAsync(
        `DELETE FROM kiosk_roster WHERE clock_code NOT IN (${kept.map(() => '?').join(', ')})`,
        kept,
      );
    },
    async get(clockCode) {
      const row = await db.getFirstAsync<{
        clock_code: number;
        first_name: string;
        state: ClockState;
      }>('SELECT clock_code, first_name, state FROM kiosk_roster WHERE clock_code = ?', [
        clockCode,
      ]);
      return row === null
        ? null
        : { clockCode: row.clock_code, firstName: row.first_name, state: row.state };
    },
    async applyStates(workers) {
      const stamp = now().toISOString();
      for (const worker of workers) {
        await db.runAsync(
          'UPDATE kiosk_roster SET state = ?, updated_at = ? WHERE clock_code = ?',
          [worker.state, stamp, worker.clockCode],
        );
      }
    },
    async clear() {
      await db.runAsync('DELETE FROM kiosk_roster', []);
    },
  };
}
