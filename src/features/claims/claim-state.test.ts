import { ApiError, type OpenShift } from '@kvnann/gastroflow-contracts';
import type { LaborViolation } from '@kvnann/gastroflow-domain';
import { describe, expect, test } from 'vitest';
import {
  claimButtonState,
  claimErrorKey,
  claimFailure,
  claimSuccess,
  claimViolations,
  withdrawSuccess,
} from './claim-state';

const overlap: LaborViolation = {
  code: 'OVERLAP',
  severity: 'hard',
  limit: null,
  actual: null,
  conflictingShiftId: '0195f3a0-0000-7000-8000-000000000001',
};

function open(patch: Partial<Omit<OpenShift, 'shift'>> = {}): OpenShift {
  return {
    shift: {} as OpenShift['shift'],
    claimable: true,
    blockers: [],
    myClaim: null,
    ...patch,
  };
}

function apiError(code: ConstructorParameters<typeof ApiError>[1], details?: unknown): ApiError {
  return new ApiError(409, code, details === undefined ? {} : { details });
}

describe('claimButtonState', () => {
  test('claimable shift can be claimed, labelled by mode', () => {
    expect(claimButtonState(open(), 'instant')).toEqual({
      kind: 'claim',
      label: 'shifts:claims.claim',
      blockers: [],
    });
    expect(claimButtonState(open(), 'approval').label).toBe('shifts:claims.request');
  });

  test('pending claim shows requested', () => {
    const state = claimButtonState(open({ myClaim: { id: 'c', status: 'pending' } }), 'approval');
    expect(state.kind).toBe('requested');
  });

  test('requested wins over claimable false', () => {
    const state = claimButtonState(
      open({ claimable: false, myClaim: { id: 'c', status: 'pending' } }),
      'approval',
    );
    expect(state.kind).toBe('requested');
  });

  test.each(['auto', 'approved'] as const)('%s claim is mine', (status) => {
    expect(claimButtonState(open({ myClaim: { id: 'c', status } }), 'instant').kind).toBe('taken');
  });

  test('blocked carries the blocker', () => {
    expect(
      claimButtonState(open({ claimable: false, blockers: [overlap] }), 'instant'),
    ).toMatchObject({ kind: 'blocked', blockers: [overlap] });
  });

  test.each(['rejected', 'withdrawn'] as const)(
    '%s claim can be claimed again while claimable',
    (status) => {
      expect(claimButtonState(open({ myClaim: { id: 'c', status } }), 'approval').kind).toBe(
        'claim',
      );
    },
  );

  test('rejected claim on a shift that is no longer claimable is blocked', () => {
    expect(
      claimButtonState(
        open({ claimable: false, myClaim: { id: 'c', status: 'rejected' } }),
        'approval',
      ).kind,
    ).toBe('blocked');
  });
});

describe('claimErrorKey', () => {
  test('race lost maps to the taken text', () => {
    expect(claimErrorKey(apiError('SHIFT_ALREADY_TAKEN'))).toBe('errors:SHIFT_ALREADY_TAKEN');
  });

  test('not claimable names the first blocker', () => {
    expect(claimErrorKey(apiError('SHIFT_NOT_CLAIMABLE', [overlap]))).toBe(
      'shifts:violations.OVERLAP',
    );
  });

  test('not claimable without blockers uses the generic claim text', () => {
    expect(claimErrorKey(apiError('SHIFT_NOT_CLAIMABLE', []))).toBe('errors:SHIFT_NOT_CLAIMABLE');
  });

  test('labor rule violation and unknown codes', () => {
    expect(claimErrorKey(apiError('LABOR_RULE_VIOLATION', [overlap]))).toBe(
      'errors:LABOR_RULE_VIOLATION',
    );
    expect(claimErrorKey(new Error('boom'))).toBe('errors:INTERNAL');
  });
});

describe('claimViolations', () => {
  test('reads the violations of both rule errors, ignores malformed details', () => {
    expect(claimViolations(apiError('SHIFT_NOT_CLAIMABLE', [overlap]))).toEqual([overlap]);
    expect(claimViolations(apiError('LABOR_RULE_VIOLATION', [overlap]))).toEqual([overlap]);
    expect(claimViolations(apiError('LABOR_RULE_VIOLATION', 'x'))).toEqual([]);
    expect(claimViolations(apiError('SHIFT_ALREADY_TAKEN', [overlap]))).toEqual([]);
  });
});

describe('claim outcomes', () => {
  test('success text follows the claim mode', () => {
    expect(claimSuccess('instant').messageKey).toBe('shifts:openShifts.claimed');
    expect(claimSuccess('approval').messageKey).toBe('shifts:openShifts.requested');
    expect(withdrawSuccess().kind).toBe('success');
  });

  test('a lost race becomes an error outcome that does not depend on the card', () => {
    expect(claimFailure(apiError('SHIFT_ALREADY_TAKEN'))).toEqual({
      kind: 'error',
      messageKey: 'errors:SHIFT_ALREADY_TAKEN',
      violations: [],
    });
  });

  test('rule violations travel with the outcome', () => {
    expect(claimFailure(apiError('LABOR_RULE_VIOLATION', [overlap])).violations).toEqual([overlap]);
  });
});

describe('blocked without blockers', () => {
  test('owners get the blocked state with no blocker, so the UI explains instead of offering a button', () => {
    expect(claimButtonState(open({ claimable: false }), 'instant')).toEqual({
      kind: 'blocked',
      label: 'app:claims.blocked',
      blockers: [],
    });
  });
});
