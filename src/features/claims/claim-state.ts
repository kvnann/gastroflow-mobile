import {
  ApiError,
  laborRuleViolationDetailsSchema,
  shiftNotClaimableDetailsSchema,
  type ClaimMode,
  type OpenShift,
} from '@kvnann/gastroflow-contracts';
import type { LaborViolation } from '@kvnann/gastroflow-domain';
import { errorCode } from '@/features/auth/auth-errors';

export interface ClaimButtonState {
  kind: 'claim' | 'requested' | 'taken' | 'blocked';
  /** i18n key, namespace-prefixed. */
  label: string;
  blockers: LaborViolation[];
}

/**
 * What the claim control of an open shift shows. An own pending claim comes first because the
 * server reports such a shift as not claimable, yet it must stay withdrawable; a rejected or
 * withdrawn claim counts as no claim.
 */
export function claimButtonState(item: OpenShift, claimMode: ClaimMode): ClaimButtonState {
  const status = item.myClaim?.status;
  if (status === 'pending') {
    return { kind: 'requested', label: 'shifts:openShifts.pending', blockers: [] };
  }
  if (status === 'auto' || status === 'approved') {
    return { kind: 'taken', label: 'app:claims.yours', blockers: [] };
  }
  if (!item.claimable) {
    return { kind: 'blocked', label: 'app:claims.blocked', blockers: item.blockers };
  }
  return {
    kind: 'claim',
    label: claimMode === 'instant' ? 'shifts:claims.claim' : 'shifts:claims.request',
    blockers: [],
  };
}

/** The rule violations a claim error carries; empty for every other error. */
export function claimViolations(error: unknown): LaborViolation[] {
  if (!(error instanceof ApiError)) return [];
  const schema =
    error.code === 'SHIFT_NOT_CLAIMABLE'
      ? shiftNotClaimableDetailsSchema
      : error.code === 'LABOR_RULE_VIOLATION'
        ? laborRuleViolationDetailsSchema
        : null;
  const parsed = schema?.safeParse(error.details);
  return parsed?.success ? parsed.data : [];
}

/**
 * Translation key for a failed claim. A shift that cannot be claimed names its first blocker, so
 * the worker learns why; everything else uses the error's own text.
 */
export function claimErrorKey(error: unknown): string {
  const first = error instanceof ApiError ? claimViolations(error)[0] : undefined;
  if (error instanceof ApiError && error.code === 'SHIFT_NOT_CLAIMABLE' && first) {
    return `shifts:violations.${first.code}`;
  }
  return `errors:${errorCode(error)}`;
}

export interface ClaimOutcome {
  kind: 'success' | 'error';
  /** i18n key, namespace-prefixed. */
  messageKey: string;
  violations: LaborViolation[];
}

/** Feedback after a claim succeeded: instantly taken or request sent. */
export function claimSuccess(mode: ClaimMode): ClaimOutcome {
  return {
    kind: 'success',
    messageKey: mode === 'instant' ? 'shifts:openShifts.claimed' : 'shifts:openShifts.requested',
    violations: [],
  };
}

/** Feedback after a withdrawn request. */
export function withdrawSuccess(): ClaimOutcome {
  return { kind: 'success', messageKey: 'app:claims.withdrawn', violations: [] };
}

/** Feedback for a failed claim or withdraw, with the rule violations the server named. */
export function claimFailure(error: unknown): ClaimOutcome {
  return { kind: 'error', messageKey: claimErrorKey(error), violations: claimViolations(error) };
}
