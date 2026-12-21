import { endpoints, ApiError } from '@kvnann/gastroflow-contracts';
import type { TimeEventType } from '@kvnann/gastroflow-domain';
import { getRandomBytes } from 'expo-crypto';
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from 'react';
import {
  actionEvent,
  initialKioskFlow,
  kioskFlowReducer,
  needsIdleReturn,
  reconcileWorker,
  returnDelayMs,
  stateAfter,
  workerClockCode,
  type KioskFlowState,
  type VerifyFailure,
} from './kiosk-flow';
import { isDeviceRevoked, isOfflineFailure, lockedMinutes } from './kiosk-errors';
import { kioskApi } from './kiosk-instances';
import { useKioskMode } from './kiosk-mode';
import { useIdleReturn } from './use-idle-return';
import { useKioskSync, type KioskSync } from './use-kiosk-sync';
import { uuidv7 } from './uuidv7';

export interface KioskSession {
  flow: KioskFlowState;
  sync: KioskSync;
  digit: (digit: string) => void;
  deleteDigit: () => void;
  next: () => void;
  back: () => void;
  act: (type: TimeEventType) => Promise<void>;
  /** Back to the empty keypad, dropping the PIN and ticket. */
  cancel: () => void;
  /** Any touch on the screen postpones the return to the keypad. */
  touch: () => void;
}

const KioskSessionContext = createContext<KioskSession | null>(null);

export function useKioskSession(): KioskSession {
  const value = use(KioskSessionContext);
  if (value === null) throw new Error('useKioskSession must be used inside KioskSessionProvider');
  return value;
}

function failureOf(error: unknown): VerifyFailure {
  if (error instanceof ApiError) {
    if (error.code === 'KIOSK_LOCKED') return { kind: 'locked', minutes: lockedMinutes(error) };
    if (error.code === 'KIOSK_CREDENTIALS_INVALID') return { kind: 'credentials' };
    if (error.code === 'KIOSK_NOT_STORE_MEMBER') return { kind: 'not-member' };
    return { kind: 'other', code: error.code };
  }
  return { kind: 'other', code: 'INTERNAL' };
}

/**
 * Runs the keypad flow of the tablet: verify online first, fall back to the cached roster only
 * when the server cannot be reached, queue the action before confirming it, and return to an
 * empty keypad after 10 s (3 s after a confirmation).
 */
export function KioskSessionProvider({ children }: { children: ReactNode }) {
  const { markRevoked } = useKioskMode();
  const sync = useKioskSync();
  const [flow, dispatch] = useReducer(kioskFlowReducer, initialKioskFlow);
  const flowRef = useRef(flow);
  const attempt = useRef(0);
  const acting = useRef(false);
  const syncRef = useRef(sync);
  useEffect(() => {
    flowRef.current = flow;
    syncRef.current = sync;
  });

  const reset = useCallback((): void => {
    // A verification still in flight must not bring the previous worker back.
    attempt.current += 1;
    dispatch({ type: 'reset' });
  }, []);

  useEffect(() => {
    if (flow.step !== 'verifying') return;
    attempt.current += 1;
    const mine = attempt.current;
    const { clockCode, pin } = flow;
    void (async () => {
      try {
        // Own unsent events first: the server's state would otherwise ignore them (a second start).
        const waiting = await syncRef.current.flush().catch(() => 0);
        const answer = await kioskApi.call(endpoints.kiosk.verify, {
          body: { clockCode: Number(clockCode), pin },
        });
        if (attempt.current !== mine) return;
        syncRef.current.setReachable(true);
        const cached =
          waiting > 0
            ? await (await syncRef.current.roster()).get(Number(clockCode)).catch(() => null)
            : null;
        if (attempt.current !== mine) return;
        const worker = reconcileWorker(answer, cached?.state ?? null, waiting);
        dispatch({ type: 'verified', worker, at: Date.now() });
      } catch (error) {
        if (attempt.current !== mine) return;
        if (isDeviceRevoked(error)) {
          await markRevoked();
          return;
        }
        if (isOfflineFailure(error)) {
          syncRef.current.setReachable(false);
          const cached = await (
            await syncRef.current.roster()
          )
            .get(Number(clockCode))
            .catch(() => null);
          if (attempt.current !== mine) return;
          dispatch({
            type: 'offlineWorker',
            member: cached === null ? null : { firstName: cached.firstName, state: cached.state },
          });
          return;
        }
        dispatch({ type: 'verifyFailed', failure: failureOf(error) });
      }
    })();
  }, [flow, markRevoked]);

  const act = useCallback(async (type: TimeEventType): Promise<void> => {
    const state = flowRef.current;
    if (acting.current) return;
    const now = new Date();
    const event = actionEvent(state, type, now, uuidv7(now.getTime(), getRandomBytes(10)));
    if (event === null) {
      if (state.step === 'worker') dispatch({ type: 'ticketExpired' });
      return;
    }
    acting.current = true;
    try {
      // Durable first: the confirmation promises the clock event exists.
      await syncRef.current.enqueue(event);
      const clockCode = workerClockCode(state);
      if (clockCode !== null) {
        await (
          await syncRef.current.roster()
        )
          .applyStates([{ clockCode, state: stateAfter(type) }])
          .catch(() => undefined);
      }
      dispatch({ type: 'acted', actionType: type, occurredAt: event.occurredAt });
    } catch {
      dispatch({ type: 'actFailed' });
    } finally {
      acting.current = false;
    }
  }, []);

  const { touch } = useIdleReturn(needsIdleReturn(flow), returnDelayMs(flow), reset, flow);

  const value = useMemo<KioskSession>(
    () => ({
      flow,
      sync,
      digit: (digit) => {
        dispatch({ type: 'digit', digit });
      },
      deleteDigit: () => {
        dispatch({ type: 'delete' });
      },
      next: () => {
        dispatch({ type: 'next' });
      },
      back: () => {
        dispatch({ type: 'back' });
      },
      act,
      cancel: reset,
      touch,
    }),
    [flow, sync, act, reset, touch],
  );
  return <KioskSessionContext value={value}>{children}</KioskSessionContext>;
}
