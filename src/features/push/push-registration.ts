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
  /** Best effort: removes this device's token from the signed-in account; never throws. */
  unregister(): Promise<void>;
}

const PROMPTED_KEY = 'gf.pushPrompted.';
/** SecureStore key of the token this device registered last. */
export const PUSH_TOKEN_KEY = 'gf.pushToken';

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
    async unregister() {
      if (!available()) return;
      try {
        const token = await deps.storage.getItemAsync(PUSH_TOKEN_KEY);
        if (token === null) return;
        await deps.api.unregister({ token });
        await deps.storage.deleteItemAsync(PUSH_TOKEN_KEY);
      } catch {
        // Offline or already expired: signing out must not wait on it.
      }
    },
  };
}
