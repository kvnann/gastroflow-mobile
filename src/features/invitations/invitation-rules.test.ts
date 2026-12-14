import { ApiError } from '@kvnann/gastroflow-contracts';
import { describe, expect, it } from 'vitest';
import {
  afterSignInTarget,
  clearsInvitationOnAcceptError,
  isInvitationTerminal,
  keepsInvitationAfterLeaving,
} from './invitation-rules';

const token = 'a'.repeat(43);

describe('afterSignInTarget', () => {
  it('goes home without a stored invitation', () => {
    expect(afterSignInTarget(null)).toEqual({ kind: 'home' });
  });

  it('goes home when the stored value is not a token', () => {
    expect(afterSignInTarget('')).toEqual({ kind: 'home' });
  });

  it('opens the invitation for a stored token', () => {
    expect(afterSignInTarget(token)).toEqual({ kind: 'invite', token });
  });
});

describe('keepsInvitationAfterLeaving', () => {
  it('keeps the token only when the user signed in', () => {
    expect(keepsInvitationAfterLeaving(true)).toBe(true);
    expect(keepsInvitationAfterLeaving(false)).toBe(false);
  });
});

describe('clearsInvitationOnAcceptError', () => {
  it.each(['INVITATION_EMAIL_MISMATCH', 'NOT_FOUND', 'TOKEN_INVALID', 'CONFLICT', 'TOKEN_EXPIRED'])(
    'clears for %s',
    (code) => {
      expect(clearsInvitationOnAcceptError(new ApiError(400, code as never))).toBe(true);
    },
  );

  it('keeps the token for a network failure', () => {
    expect(clearsInvitationOnAcceptError(new ApiError(0, 'NETWORK_ERROR'))).toBe(false);
    expect(clearsInvitationOnAcceptError(new Error('boom'))).toBe(false);
  });
});

describe('isInvitationTerminal', () => {
  it('never is without a token', () => {
    expect(
      isInvitationTerminal({
        hasToken: false,
        error: new ApiError(404, 'NOT_FOUND'),
        expired: false,
      }),
    ).toBe(false);
  });

  it('is for an unknown or expired invitation', () => {
    expect(
      isInvitationTerminal({
        hasToken: true,
        error: new ApiError(404, 'NOT_FOUND'),
        expired: false,
      }),
    ).toBe(true);
    expect(
      isInvitationTerminal({
        hasToken: true,
        error: new ApiError(410, 'TOKEN_EXPIRED'),
        expired: false,
      }),
    ).toBe(true);
    expect(isInvitationTerminal({ hasToken: true, error: null, expired: true })).toBe(true);
  });

  it('is not for a failure that may pass', () => {
    expect(
      isInvitationTerminal({
        hasToken: true,
        error: new ApiError(0, 'NETWORK_ERROR'),
        expired: false,
      }),
    ).toBe(false);
    expect(isInvitationTerminal({ hasToken: true, error: null, expired: false })).toBe(false);
  });
});
