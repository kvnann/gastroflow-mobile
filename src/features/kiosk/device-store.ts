import { kioskDeviceContextSchema, type KioskDeviceContext } from '@kvnann/gastroflow-contracts';
import type { KeyValueStorage } from '@/lib/secure-token-store';

export const DEVICE_TOKEN_KEY = 'kiosk-device-token';
export const DEVICE_CONTEXT_KEY = 'kiosk-device-context';

export interface DeviceStore {
  /** Reads the paired device; unreadable or incomplete data is cleared and gives null. */
  load(): Promise<{ token: string; device: KioskDeviceContext } | null>;
  /** The context of a tablet whose token is gone (revoked), so it can still show the revoked screen. */
  loadRevoked(): Promise<KioskDeviceContext | null>;
  save(token: string, device: KioskDeviceContext): Promise<void>;
  /** Drops the token only; the context stays until the tablet is paired again or unpaired. */
  revoke(): Promise<void>;
  clear(): Promise<void>;
  /** The token for `Authorization: Device`; synchronous once `load` or `save` ran. */
  token(): string | null;
}

function parseContext(raw: string | null): KioskDeviceContext | null {
  if (raw === null) return null;
  try {
    const parsed = kioskDeviceContextSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** The device token and context live in secure storage only, never in SQLite, logs or query data. */
export function createDeviceStore(storage: KeyValueStorage): DeviceStore {
  let token: string | null = null;

  const removeBoth = async (): Promise<void> => {
    await Promise.all([
      storage.deleteItemAsync(DEVICE_TOKEN_KEY),
      storage.deleteItemAsync(DEVICE_CONTEXT_KEY),
    ]);
  };

  return {
    async load() {
      const [storedToken, storedContext] = await Promise.all([
        storage.getItemAsync(DEVICE_TOKEN_KEY),
        storage.getItemAsync(DEVICE_CONTEXT_KEY),
      ]);
      const device = parseContext(storedContext);
      if (storedToken === null || storedToken === '') {
        token = null;
        return null;
      }
      if (device === null) {
        token = null;
        await removeBoth();
        return null;
      }
      token = storedToken;
      return { token: storedToken, device };
    },
    async loadRevoked() {
      const stored = await storage.getItemAsync(DEVICE_CONTEXT_KEY);
      const device = parseContext(stored);
      if (stored !== null && device === null) await removeBoth();
      return device;
    },
    async save(newToken, device) {
      await storage.setItemAsync(DEVICE_CONTEXT_KEY, JSON.stringify(device));
      await storage.setItemAsync(DEVICE_TOKEN_KEY, newToken);
      token = newToken;
    },
    async revoke() {
      token = null;
      await storage.deleteItemAsync(DEVICE_TOKEN_KEY);
    },
    async clear() {
      // Before any await: a request that starts now must not carry a token that is being deleted.
      token = null;
      await removeBoth();
    },
    token: () => token,
  };
}
