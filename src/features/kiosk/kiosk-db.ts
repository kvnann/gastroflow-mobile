import * as SQLite from 'expo-sqlite';
import { createRosterCache, type RosterCache } from './roster-cache';
import { createSqliteQueueStorage, kioskSchemaSql, type SqlDb } from './sqlite-queue-storage';
import type { QueueStorage } from './event-queue';

let opened: Promise<SqlDb> | null = null;

/** The tablet's database; created on first use and kept open for the life of the app. */
export function kioskDb(): Promise<SqlDb> {
  opened ??= (async () => {
    const db = await SQLite.openDatabaseAsync('kiosk.db');
    await db.execAsync(kioskSchemaSql);
    return db;
  })();
  // A failed open must not be remembered, or the tablet could never recover without a restart.
  opened.catch(() => {
    opened = null;
  });
  return opened;
}

export async function kioskQueue(): Promise<QueueStorage> {
  return createSqliteQueueStorage(await kioskDb());
}

export async function kioskRoster(): Promise<RosterCache> {
  return createRosterCache(await kioskDb());
}

/**
 * Forgets what a tablet knows about its store: always the roster (names of the staff), and the
 * queue only when the tablet is unpaired on purpose (the queue is then empty).
 */
export async function clearKioskData(options: { queue: boolean }): Promise<void> {
  const db = await kioskDb();
  await db.runAsync('DELETE FROM kiosk_roster', []);
  if (options.queue) await db.runAsync('DELETE FROM kiosk_queue', []);
}
