import { ApiError } from '@kvnann/gastroflow-contracts';
import { parseInviteToken } from './pending-invitation';

/** Where a fresh sign-in lands. */
export type AfterSignInTarget = { kind: 'home' } | { kind: 'invite'; token: string };

/** The invitation a sign-in was started for, or home when none is stored or the value is not a token. */
export function afterSignInTarget(stored: string | null): AfterSignInTarget {
  const token = parseInviteToken(stored);
  return token === null ? { kind: 'home' } : { kind: 'invite', token };
}

/**
 * Whether the pending invitation survives leaving the sign-in screens: only a completed sign-in
 * uses it; otherwise another account signing in later must not be sent to it.
 */
export function keepsInvitationAfterLeaving(signedIn: boolean): boolean {
  return signedIn;
}

/** The link is unknown, used or past its date: no later attempt can succeed. */
export function isInvitationGone(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.code === 'NOT_FOUND' || error.code === 'TOKEN_INVALID' || error.code === 'CONFLICT')
  );
}

export function isInvitationExpired(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'TOKEN_EXPIRED';
}

/** A kept token would bring the user back to the same dead end after every sign-in. */
export function clearsInvitationOnAcceptError(error: unknown): boolean {
  return (
    (error instanceof ApiError && error.code === 'INVITATION_EMAIL_MISMATCH') ||
    isInvitationGone(error) ||
    isInvitationExpired(error)
  );
}

/** A token that can never succeed must not send the next sign-in back to the invitation. */
export function isInvitationTerminal(input: {
  hasToken: boolean;
  error: unknown;
  expired: boolean;
}): boolean {
  return (
    input.hasToken &&
    (input.expired || isInvitationGone(input.error) || isInvitationExpired(input.error))
  );
}
