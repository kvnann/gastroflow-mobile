import type { KioskDeviceContext } from '@kvnann/gastroflow-contracts';
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { clearKioskData } from './kiosk-db';
import { deviceStore } from './kiosk-instances';

export type KioskModeState =
  | { status: 'loading' }
  /** A worker's phone: no device token. */
  | { status: 'worker' }
  | { status: 'kiosk'; device: KioskDeviceContext }
  /** The server refused the token; the tablet keeps its queue and waits to be paired again. */
  | { status: 'revoked'; device: KioskDeviceContext };

export interface KioskModeValue {
  state: KioskModeState;
  /** Stores the token and switches the app to kiosk mode. */
  enter: (token: string, device: KioskDeviceContext) => Promise<void>;
  /** Ends kiosk mode on purpose (manager) or after pairing was abandoned: deletes token and context. */
  leave: () => Promise<void>;
  /** The server answered 401 `KIOSK_DEVICE_REVOKED`: the token is deleted, the screen changes. */
  markRevoked: () => Promise<void>;
}

const KioskModeContext = createContext<KioskModeValue | null>(null);

export function useKioskMode(): KioskModeValue {
  const value = use(KioskModeContext);
  if (value === null) throw new Error('useKioskMode must be used inside KioskModeProvider');
  return value;
}

/** The mode is decided once at launch from secure storage, so a stored token always means kiosk. */
export function KioskModeProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<KioskModeState>({ status: 'loading' });

  useEffect(() => {
    void (async () => {
      let next: KioskModeState = { status: 'worker' };
      try {
        const paired = await deviceStore.load();
        if (paired !== null) {
          next = { status: 'kiosk', device: paired.device };
        } else {
          const revoked = await deviceStore.loadRevoked();
          if (revoked !== null) next = { status: 'revoked', device: revoked };
        }
      } catch {
        // shortcut: an unreadable keychain starts as a phone; the next launch reads it again.
      }
      setState(next);
    })();
  }, []);

  const enter = useCallback(async (token: string, device: KioskDeviceContext): Promise<void> => {
    // A tablet paired to another store must not show the old store's roster.
    await clearKioskData({ queue: false }).catch(() => undefined);
    await deviceStore.save(token, device);
    setState({ status: 'kiosk', device });
  }, []);

  const leave = useCallback(async (): Promise<void> => {
    await deviceStore.clear();
    await clearKioskData({ queue: true }).catch(() => undefined);
    setState({ status: 'worker' });
  }, []);

  const markRevoked = useCallback(async (): Promise<void> => {
    const device = await deviceStore.loadRevoked();
    await deviceStore.revoke();
    // The queue stays (its events may still reach the server after re-pairing); the staff names go.
    await clearKioskData({ queue: false }).catch(() => undefined);
    setState((current) => {
      const known = current.status === 'kiosk' ? current.device : device;
      return known === null ? { status: 'worker' } : { status: 'revoked', device: known };
    });
  }, []);

  const value = useMemo(
    () => ({ state, enter, leave, markRevoked }),
    [state, enter, leave, markRevoked],
  );
  return <KioskModeContext value={value}>{children}</KioskModeContext>;
}
