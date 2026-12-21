import { endpoints, type KioskEvent } from '@kvnann/gastroflow-contracts';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { clockOffMinutes } from './clock-warning';
import { syncQueue } from './event-queue';
import { isDeviceRevoked, isOfflineFailure } from './kiosk-errors';
import { ROSTER_REFRESH_MS } from './kiosk-constants';
import { kioskQueue, kioskRoster } from './kiosk-db';
import { kioskApi } from './kiosk-instances';
import { useKioskMode } from './kiosk-mode';
import type { RosterCache } from './roster-cache';

/** The queue is looked at this often; what is actually due is decided by each event's backoff. */
const POLL_MS = 5_000;

export interface KioskSync {
  /** The last call to the server failed, so the tablet works from its cache. */
  offline: boolean;
  pendingCount: number;
  lastServerTime: string | null;
  /** Minutes the tablet's clock differed from the server's at the last answer. */
  clockOff: number;
  /** Stores the event durably, then tries to send it at once. Rejects when it could not be stored. */
  enqueue: (event: KioskEvent) => Promise<void>;
  /** Tries every waiting event now and resolves with how many are still waiting. */
  flush: () => Promise<number>;
  roster: () => Promise<RosterCache>;
  /** Verify tells the sync whether the server could be reached. */
  setReachable: (reachable: boolean) => void;
}

/**
 * Keeps the offline queue flowing: a try on every new event, on foreground, and on a 5 s poll
 * (backoff decides what is due), plus the roster refresh every 15 minutes while nothing is
 * pending (a refresh would otherwise overwrite local states the server has not seen yet).
 */
export function useKioskSync(): KioskSync {
  const { markRevoked } = useKioskMode();
  const [offline, setOffline] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [lastServerTime, setLastServerTime] = useState<string | null>(null);
  const [clockOff, setClockOff] = useState(0);
  const inFlight = useRef<Promise<void> | null>(null);
  // Bumped by every request made while a run is active; a run repeats until it has seen them all.
  const requested = useRef(0);
  const lastRosterAt = useRef(0);

  const sample = useCallback((serverTime: string): void => {
    setLastServerTime(serverTime);
    setClockOff(clockOffMinutes(serverTime, new Date()));
  }, []);

  const refreshRoster = useCallback(async (): Promise<void> => {
    try {
      const [roster, answer] = await Promise.all([
        kioskRoster(),
        kioskApi.call(endpoints.kiosk.roster),
      ]);
      await roster.replace(answer.members);
      lastRosterAt.current = Date.now();
      setOffline(false);
      sample(answer.generatedAt);
    } catch (error) {
      // Try again in 30 s rather than on every poll while the network is down.
      lastRosterAt.current = Date.now() - ROSTER_REFRESH_MS + 30_000;
      if (isDeviceRevoked(error)) await markRevoked();
      else if (isOfflineFailure(error)) setOffline(true);
    }
  }, [markRevoked, sample]);

  const loop = useCallback(async (): Promise<void> => {
    try {
      let seen: number;
      do {
        seen = requested.current;
        const [storage, roster] = await Promise.all([kioskQueue(), kioskRoster()]);
        const outcome = await syncQueue({
          storage,
          send: (batch) => kioskApi.call(endpoints.kiosk.events, { body: batch }),
          now: () => new Date(),
        });
        setPendingCount(outcome.remaining);
        if (outcome.status === 'revoked') {
          await markRevoked();
          return;
        }
        if (outcome.status === 'offline') setOffline(true);
        if (outcome.status === 'synced') setOffline(false);
        if (outcome.serverTime !== null) sample(outcome.serverTime);
        // Only an empty queue: with events still waiting, the local states are ahead of the server's.
        if (outcome.remaining === 0) await roster.applyStates(outcome.workers);
        if (outcome.remaining === 0 && outcome.status !== 'offline') {
          if (Date.now() - lastRosterAt.current >= ROSTER_REFRESH_MS) await refreshRoster();
        }
      } while (requested.current !== seen);
    } catch {
      // A broken database must not crash the tablet; the next poll tries again.
    }
  }, [markRevoked, refreshRoster, sample]);

  /** One sync at a time; a request made meanwhile repeats the run, and every caller can wait for it. */
  const run = useCallback((): Promise<void> => {
    if (inFlight.current !== null) {
      requested.current += 1;
      return inFlight.current;
    }
    const started = loop().finally(() => {
      inFlight.current = null;
    });
    inFlight.current = started;
    return started;
  }, [loop]);

  const flush = useCallback(async (): Promise<number> => {
    const storage = await kioskQueue();
    await storage.releaseAll(new Date());
    await run();
    return storage.count();
  }, [run]);

  useEffect(() => {
    // Deferred: the first run reads the database and then sets state.
    const first = setTimeout(() => {
      void run();
    }, 0);
    const timer = setInterval(() => {
      void run();
    }, POLL_MS);
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') void run();
    });
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      subscription.remove();
    };
  }, [run]);

  const enqueue = useCallback(
    async (event: KioskEvent): Promise<void> => {
      const storage = await kioskQueue();
      const stamp = new Date().toISOString();
      await storage.put({ ...event, attempts: 0, nextAttemptAt: stamp, createdAt: stamp });
      setPendingCount(await storage.count());
      void run();
    },
    [run],
  );

  return useMemo(
    () => ({
      offline,
      pendingCount,
      lastServerTime,
      clockOff,
      enqueue,
      flush,
      roster: kioskRoster,
      setReachable: (reachable: boolean) => {
        setOffline(!reachable);
      },
    }),
    [offline, pendingCount, lastServerTime, clockOff, enqueue, flush],
  );
}
