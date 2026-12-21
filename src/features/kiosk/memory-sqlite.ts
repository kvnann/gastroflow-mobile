import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { kioskSchemaSql, type SqlDb, type SqlValue } from './sqlite-queue-storage';

/** In-memory SQLite with the kiosk's schema, for tests of the real SQL (never imported by the app). */
export function memorySqlite(): SqlDb {
  const db = new DatabaseSync(':memory:');
  db.exec(kioskSchemaSql);
  const bind = (params: SqlValue[]): SQLInputValue[] => params;
  return {
    execAsync: (source) => {
      db.exec(source);
      return Promise.resolve();
    },
    runAsync: (source, params) => Promise.resolve(db.prepare(source).run(...bind(params))),
    getAllAsync: <T>(source: string, params: SqlValue[]) =>
      Promise.resolve(db.prepare(source).all(...bind(params)) as T[]),
    getFirstAsync: <T>(source: string, params: SqlValue[]) =>
      Promise.resolve((db.prepare(source).get(...bind(params)) as T | undefined) ?? null),
  };
}
