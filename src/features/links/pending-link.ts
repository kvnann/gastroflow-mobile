import type { KeyValueStorage } from '@/lib/secure-token-store';
import type { NotificationRoute } from '@/features/push/notification-route';
import { appLinkHref, parseAppLink } from './app-link';

/** SecureStore key of the link waiting for a sign-in. */
export const PENDING_LINK_KEY = 'gf.pendingLink';

export interface PendingLink {
  /** Remembers a destination across the sign-in detour; ignored while suppressed. */
  save(route: NotificationRoute): Promise<void>;
  /** Returns the remembered destination and forgets it. */
  take(): Promise<NotificationRoute | null>;
  clear(): Promise<void>;
  /** While suppressed nothing is saved: an explicit sign-out must not carry the screen to the next user. */
  suppress(on: boolean): void;
}

/** Keeps one deep link opened while signed out, in memory and in secure storage; never throws. */
export function createPendingLink(storage: KeyValueStorage): PendingLink {
  let memory: NotificationRoute | null = null;
  let suppressed = false;
  return {
    async save(route) {
      if (suppressed) return;
      memory = route;
      try {
        await storage.setItemAsync(PENDING_LINK_KEY, appLinkHref(route));
      } catch {
        // The in-memory copy still covers a sign-in without a restart.
      }
    },
    async take() {
      const inMemory = memory;
      memory = null;
      let stored: string | null = null;
      try {
        stored = await storage.getItemAsync(PENDING_LINK_KEY);
        await storage.deleteItemAsync(PENDING_LINK_KEY);
      } catch {
        // An unreadable entry counts as none.
      }
      return inMemory ?? (stored === null ? null : parseAppLink(stored));
    },
    async clear() {
      memory = null;
      try {
        await storage.deleteItemAsync(PENDING_LINK_KEY);
      } catch {
        // Revalidated on every use.
      }
    },
    suppress(on) {
      suppressed = on;
    },
  };
}
