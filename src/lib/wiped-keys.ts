import { LAST_CONTEXT_KEY } from '@/features/context/resolve-context';
import { PENDING_INVITE_KEY } from '@/features/invitations/pending-invitation';
import { DEVICE_CONTEXT_KEY, DEVICE_TOKEN_KEY } from '@/features/kiosk/device-store';
import { PENDING_LINK_KEY } from '@/features/links/pending-link';
import { PUSH_RELEASE_KEY, PUSH_TOKEN_KEY } from '@/features/push/push-registration';
import { REFRESH_TOKEN_KEY } from './secure-token-store';

/** Keychain entries that must not survive an uninstall: the next install starts without them. */
export const wipedKeys: readonly string[] = [
  REFRESH_TOKEN_KEY,
  LAST_CONTEXT_KEY,
  PENDING_INVITE_KEY,
  PUSH_TOKEN_KEY,
  PUSH_RELEASE_KEY,
  PENDING_LINK_KEY,
  DEVICE_TOKEN_KEY,
  DEVICE_CONTEXT_KEY,
];
