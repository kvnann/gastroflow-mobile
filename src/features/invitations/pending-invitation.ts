import { invitationTokenSchema } from '@kvnann/gastroflow-contracts';
import type { KeyValueStorage } from '@/lib/secure-token-store';

/** SecureStore key of the invitation token waiting for a sign-in. */
export const PENDING_INVITE_KEY = 'gf.pendingInvite';

/** The token from a link parameter, or null when it is missing, repeated or not shaped like a token. */
export function parseInviteToken(param: unknown): string | null {
  const parsed = invitationTokenSchema.safeParse({ token: param });
  return parsed.success ? parsed.data.token : null;
}

export interface PendingInvitation {
  /** Remembers a valid token across the sign-in detour; anything else is ignored. */
  save(token: string): Promise<void>;
  /** Returns the remembered token and forgets it; null when there is none. */
  take(): Promise<string | null>;
  /** Forgets the token without reading it. */
  clear(): Promise<void>;
}

/**
 * Keeps one pending invitation token in memory and in secure storage, so it survives the app
 * being closed during registration or email verification. A storage failure never loses the
 * in-memory copy and never throws: the link can always be tapped again.
 */
export function createPendingInvitation(storage: KeyValueStorage): PendingInvitation {
  let memory: string | null = null;
  // A stored value whose delete failed in take(); it was handed out already and must not return.
  let consumed: string | null = null;
  // Operations run in call order so a clear cannot be overtaken by an earlier save.
  let queue: Promise<unknown> = Promise.resolve();

  function enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const run = queue.then(operation, operation);
    queue = run.catch(() => undefined);
    return run;
  }

  return {
    save(token) {
      const valid = parseInviteToken(token);
      if (valid === null) return Promise.resolve();
      memory = valid;
      consumed = null;
      return enqueue(async () => {
        try {
          await storage.setItemAsync(PENDING_INVITE_KEY, valid);
        } catch {
          // The in-memory copy still covers a sign-in without a restart.
        }
      });
    },
    take() {
      const inMemory = memory;
      memory = null;
      return enqueue(async () => {
        let stored: string | null = null;
        try {
          stored = await storage.getItemAsync(PENDING_INVITE_KEY);
          if (stored !== null && stored === consumed) stored = null;
          await storage.deleteItemAsync(PENDING_INVITE_KEY);
        } catch {
          // An unreadable entry is treated as none; a stuck one is remembered as handed out.
          if (stored !== null) consumed = stored;
        }
        const token = inMemory ?? parseInviteToken(stored);
        if (token !== null) consumed = token;
        return token;
      });
    },
    clear() {
      memory = null;
      return enqueue(async () => {
        try {
          await storage.deleteItemAsync(PENDING_INVITE_KEY);
        } catch {
          // Nothing more can be done; the entry is revalidated on every use.
        }
      });
    },
  };
}
