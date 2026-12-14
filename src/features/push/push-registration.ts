import type { RegisterPushTokenRequest } from '@kvnann/gastroflow-contracts';
import type { KeyValueStorage } from '@/lib/secure-token-store';

export type PermissionStatus = 'granted' | 'denied' | 'undetermined';
export type RegistrationResult = 'registered' | 'denied' | 'unavailable';

/** Everything platform- and network-specific, injected so the rules can be tested. */
export interface PushRegistrationDeps {
  /** False on simulators and emulators, which cannot receive pushes. */
  isDevice: boolean;
  platform: RegisterPushTokenRequest['platform'];
  /** EAS project the Expo push token belongs to; undefined in builds without one. */
  projectId: string | undefined;
  storage: KeyValueStorage;
  permissions: {
    get(): Promise<PermissionStatus>;
    request(): Promise<PermissionStatus>;
  };
  getToken(projectId: string): Promise<string>;
  api: {
    register(body: RegisterPushTokenRequest): Promise<unknown>;
    unregister(body: { token: string }): Promise<unknown>;
  };
}

export interface PushRegistration {
  /** Whether the user has not yet been shown our permission card. */
  shouldPrompt(userId: string): Promise<boolean>;
  markPrompted(userId: string): Promise<void>;
  /** System permission, or `unavailable` where no push token can exist. */
  status(): Promise<PermissionStatus | 'unavailable'>;
  /** Registers this device's token; with `ask: false` the system prompt is never triggered. */
  register(options?: { ask?: boolean }): Promise<RegistrationResult>;
  /**
   * Best effort: removes this device's token from the signed-in account and never throws. A token
   * that could not be removed within `timeoutMs` is kept as pending, see `releasePending`.
   */
  unregister(options?: { timeoutMs?: number }): Promise<void>;
  /**
   * Marks this device's token as pending release without calling the server, for a session that
   * ended on its own and can no longer authorise an unregister. Never throws.
   */
  markForRelease(): Promise<void>;
  /**
   * Hands a token whose unregistration failed over to the signed-in user, who now owns it on the
   * server, and removes it again unless `keep` is set (push allowed and enabled for this user).
   */
  releasePending(options: { keep: boolean }): Promise<void>;
}

const PROMPTED_KEY = 'gf.pushPrompted.';
/** SecureStore key of the token this device registered last. */
export const PUSH_TOKEN_KEY = 'gf.pushToken';
/** SecureStore key of a token that stayed on the previous account because unregistering failed. */
export const PUSH_RELEASE_KEY = 'gf.pushRelease';
const DEFAULT_UNREGISTER_TIMEOUT_MS = 3000;

/** Rules for asking for permission and for keeping this device's push token in step with the account. */
export function createPushRegistration(deps: PushRegistrationDeps): PushRegistration {
  const available = (): boolean => deps.isDevice && deps.projectId !== undefined;
  return {
    async shouldPrompt(userId) {
      try {
        return (await deps.storage.getItemAsync(PROMPTED_KEY + userId)) === null;
      } catch {
        return false;
      }
    },
    async markPrompted(userId) {
      try {
        await deps.storage.setItemAsync(PROMPTED_KEY + userId, '1');
      } catch {
        // Worst case the card is shown once more.
      }
    },
    status: () => (available() ? deps.permissions.get() : Promise.resolve('unavailable')),
    async register(options) {
      const projectId = deps.projectId;
      if (!deps.isDevice || projectId === undefined) return 'unavailable';
      let status = await deps.permissions.get();
      if (status === 'undetermined' && options?.ask !== false) {
        status = await deps.permissions.request();
      }
      if (status !== 'granted') return 'denied';
      const token = await deps.getToken(projectId);
      await deps.api.register({ token, platform: deps.platform });
      try {
        await deps.storage.setItemAsync(PUSH_TOKEN_KEY, token);
      } catch {
        // Without the stored copy a later unregister is skipped; the server reassigns the token on the next sign-in.
      }
      return 'registered';
    },
    async unregister(options) {
      if (!available()) return;
      let token: string | null = null;
      try {
        token = await deps.storage.getItemAsync(PUSH_TOKEN_KEY);
        if (token === null) return;
        const timeoutMs = options?.timeoutMs ?? DEFAULT_UNREGISTER_TIMEOUT_MS;
        let timer: ReturnType<typeof setTimeout> | undefined;
        const timeout = new Promise<never>((_resolve, reject) => {
          timer = setTimeout(() => {
            reject(new Error('unregister timed out'));
          }, timeoutMs);
        });
        try {
          await Promise.race([deps.api.unregister({ token }), timeout]);
        } finally {
          clearTimeout(timer);
        }
        await deps.storage.deleteItemAsync(PUSH_TOKEN_KEY);
      } catch {
        // Offline or already expired: signing out must not wait on it, but the next user must not inherit the pushes.
        if (token !== null) {
          await deps.storage.setItemAsync(PUSH_RELEASE_KEY, token).catch(() => undefined);
          await deps.storage.deleteItemAsync(PUSH_TOKEN_KEY).catch(() => undefined);
        }
      }
    },
    async markForRelease() {
      try {
        const token = await deps.storage.getItemAsync(PUSH_TOKEN_KEY);
        if (token === null) return;
        await deps.storage.setItemAsync(PUSH_RELEASE_KEY, token);
        await deps.storage.deleteItemAsync(PUSH_TOKEN_KEY);
      } catch {
        // The token stays registered; the next sign-in rebinds it.
      }
    },
    async releasePending(options) {
      let token: string | null;
      try {
        token = await deps.storage.getItemAsync(PUSH_RELEASE_KEY);
      } catch {
        return;
      }
      if (token === null) return;
      try {
        // The server moves a registered token to the caller, so only then can the caller remove it.
        await deps.api.register({ token, platform: deps.platform });
        if (options.keep) {
          await deps.storage.setItemAsync(PUSH_TOKEN_KEY, token).catch(() => undefined);
        } else {
          await deps.api.unregister({ token });
        }
        await deps.storage.deleteItemAsync(PUSH_RELEASE_KEY);
      } catch {
        // The marker stays; the next sign-in tries again.
      }
    },
  };
}
