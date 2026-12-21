import type { KioskWorker } from '@kvnann/gastroflow-contracts';
import { describe, expect, it } from 'vitest';
import {
  actionEvent,
  allowedActions,
  initialKioskFlow,
  kioskFlowReducer,
  needsIdleReturn,
  reconcileWorker,
  returnDelayMs,
  type KioskFlowEvent,
  type KioskFlowState,
} from './kiosk-flow';

const worker: KioskWorker = {
  memberId: '0196a000-0000-7000-8000-000000000001',
  firstName: 'Lena',
  state: 'working',
  since: '2027-01-12T08:00:00.000Z',
  allowed: ['pause', 'end'],
  todayShifts: [{ startTime: '08:00', endTime: '16:00' }],
  ticket: 'ticket-abc',
  ticketExpiresAt: '2027-01-12T10:05:00.000Z',
};

const VERIFIED_AT = Date.parse('2027-01-12T10:00:00.000Z');

const run = (events: KioskFlowEvent[], from: KioskFlowState = initialKioskFlow): KioskFlowState =>
  events.reduce(kioskFlowReducer, from);
const digits = (value: string): KioskFlowEvent[] =>
  Array.from(value, (digit) => ({ type: 'digit', digit }));
const entered = (): KioskFlowState => run([...digits('1001'), { type: 'next' }, ...digits('7391')]);

describe('keypad entry', () => {
  it('collects the clock code, moves on with next and verifies after the fourth PIN digit', () => {
    expect(run(digits('1001'))).toMatchObject({
      step: 'keypad',
      field: 'clockCode',
      clockCode: '1001',
    });
    expect(run([...digits('1001'), { type: 'next' }, ...digits('73')])).toMatchObject({
      field: 'pin',
      pin: '73',
    });
    expect(entered()).toEqual({ step: 'verifying', clockCode: '1001', pin: '7391' });
  });

  it('needs three digits before next, takes at most seven and ignores non-digits', () => {
    expect(run([...digits('10'), { type: 'next' }])).toMatchObject({ field: 'clockCode' });
    expect(run(digits('123456789'))).toMatchObject({ clockCode: '1234567' });
    expect(run([{ type: 'digit', digit: 'x' }])).toEqual(initialKioskFlow);
  });

  it('deletes digits and goes back to the clock code without keeping the PIN', () => {
    const afterDelete = run([...digits('100'), { type: 'delete' }]);
    expect(afterDelete).toMatchObject({ clockCode: '10' });
    const back = run([...digits('1001'), { type: 'next' }, ...digits('73'), { type: 'back' }]);
    expect(back).toMatchObject({ field: 'clockCode', clockCode: '1001', pin: '' });
  });
});

describe('verify results', () => {
  it('shows the worker online and drops the PIN', () => {
    const state = run([{ type: 'verified', worker, at: VERIFIED_AT }], entered());
    expect(state).toEqual({
      step: 'worker',
      clockCode: '1001',
      worker,
      verifiedAt: VERIFIED_AT,
    });
    expect(JSON.stringify(state)).not.toContain('7391');
  });

  it('shows the wait time when locked and queues nothing', () => {
    const state = run(
      [{ type: 'verifyFailed', failure: { kind: 'locked', minutes: 15 } }],
      entered(),
    );
    expect(state).toEqual({ step: 'locked', minutes: 15 });
    expect(actionEvent(state, 'start', new Date(), 'id')).toBeNull();
  });

  it('reports wrong credentials, a foreign store and other failures without a worker screen', () => {
    expect(run([{ type: 'verifyFailed', failure: { kind: 'credentials' } }], entered())).toEqual({
      step: 'error',
      reason: 'credentials',
    });
    expect(run([{ type: 'verifyFailed', failure: { kind: 'not-member' } }], entered())).toEqual({
      step: 'error',
      reason: 'not-member',
    });
    expect(
      run(
        [{ type: 'verifyFailed', failure: { kind: 'other', code: 'BUSINESS_SUSPENDED' } }],
        entered(),
      ),
    ).toEqual({ step: 'error', reason: 'failed', code: 'BUSINESS_SUSPENDED' });
    expect(
      actionEvent(
        run([{ type: 'verifyFailed', failure: { kind: 'credentials' } }], entered()),
        'start',
        new Date(),
        'id',
      ),
    ).toBeNull();
  });

  it('goes offline with the cached state, and refuses a clock code the roster does not know', () => {
    const offline = run(
      [{ type: 'offlineWorker', member: { firstName: 'Tom', state: 'out' } }],
      entered(),
    );
    expect(offline).toMatchObject({ step: 'worker-offline', firstName: 'Tom', cachedState: 'out' });
    expect(allowedActions(offline)).toEqual(['start']);
    expect(run([{ type: 'offlineWorker', member: null }], entered())).toEqual({
      step: 'error',
      reason: 'unknown-code',
    });
  });

  it('ignores results that arrive when no verification runs', () => {
    expect(run([{ type: 'verified', worker, at: VERIFIED_AT }])).toEqual(initialKioskFlow);
  });

  it('starts a fresh entry with the next digit after an error or lock', () => {
    const failed = run([{ type: 'verifyFailed', failure: { kind: 'credentials' } }], entered());
    expect(run([{ type: 'digit', digit: '5' }], failed)).toMatchObject({
      step: 'keypad',
      clockCode: '5',
    });
    const locked = run(
      [{ type: 'verifyFailed', failure: { kind: 'locked', minutes: 3 } }],
      entered(),
    );
    expect(run([{ type: 'digit', digit: '5' }], locked)).toMatchObject({
      step: 'keypad',
      clockCode: '5',
    });
  });
});

describe('actions', () => {
  const online = run([{ type: 'verified', worker, at: VERIFIED_AT }], entered());
  const offline = run(
    [{ type: 'offlineWorker', member: { firstName: 'Tom', state: 'out' } }],
    entered(),
  );
  const now = new Date('2027-01-12T10:00:00.000Z');

  it('builds a ticket event online, without PIN and not flagged offline', () => {
    const event = actionEvent(online, 'pause', now, 'id-1');
    expect(event).toEqual({
      id: 'id-1',
      type: 'pause',
      occurredAt: now.toISOString(),
      offline: false,
      auth: { kind: 'ticket', ticket: 'ticket-abc' },
    });
    expect(JSON.stringify(event)).not.toContain('7391');
  });

  it('builds a PIN event offline with clock code and PIN, flagged offline', () => {
    expect(actionEvent(offline, 'start', now, 'id-2')).toEqual({
      id: 'id-2',
      type: 'start',
      occurredAt: now.toISOString(),
      offline: true,
      auth: { kind: 'pin', clockCode: 1001, pin: '7391' },
    });
  });

  it('refuses an action the state does not allow', () => {
    expect(actionEvent(online, 'start', now, 'id')).toBeNull();
    expect(actionEvent(offline, 'end', now, 'id')).toBeNull();
  });

  it('refuses an expired ticket and the flow then asks for the PIN again', () => {
    const late = new Date('2027-01-12T10:05:01.000Z');
    expect(actionEvent(online, 'pause', late, 'id')).toBeNull();
    expect(run([{ type: 'ticketExpired' }], online)).toEqual({
      step: 'error',
      reason: 'ticket-expired',
    });
  });

  it('never confirms an action that could not be saved', () => {
    expect(run([{ type: 'actFailed' }], online)).toEqual({ step: 'error', reason: 'not-saved' });
  });

  it('confirms with the name and drops PIN and ticket', () => {
    const state = run(
      [{ type: 'acted', actionType: 'pause', occurredAt: now.toISOString() }],
      online,
    );
    expect(state).toEqual({
      step: 'confirmed',
      type: 'pause',
      firstName: 'Lena',
      occurredAt: now.toISOString(),
    });
    expect(JSON.stringify(state)).not.toContain('ticket-abc');
  });
});

describe('ticket window under clock skew', () => {
  // The server issues the ticket for 300 s from ITS clock; the tablet only measures elapsed time.
  const cases = [
    ['6 minutes fast', 6 * 60_000 + 1_000],
    ['6 minutes slow', -6 * 60_000],
    ['a day ahead', 24 * 3_600_000],
  ] as const;
  for (const [name, skew] of cases) {
    it(`accepts a start 10 s after verify on a tablet that is ${name}`, () => {
      const at = Date.parse('2027-01-12T08:00:00.000Z') + skew;
      const out = { ...worker, state: 'out' as const, allowed: ['start' as const] };
      const state = run([{ type: 'verified', worker: out, at }], entered());
      const event = actionEvent(state, 'start', new Date(at + 10_000), 'id');
      expect(event?.auth).toEqual({ kind: 'ticket', ticket: 'ticket-abc' });
      expect(actionEvent(state, 'start', new Date(at + 301_000), 'id')).toBeNull();
    });
  }
});

describe('reconcileWorker', () => {
  it('keeps the server state when nothing is waiting on this tablet', () => {
    expect(
      reconcileWorker({ ...worker, state: 'out', allowed: ['start'] }, 'working', 0).allowed,
    ).toEqual(['start']);
  });

  it("offers what follows the tablet's own unsent start, not a second start", () => {
    const behind = { ...worker, state: 'out' as const, allowed: ['start' as const] };
    const shown = reconcileWorker(behind, 'working', 1);
    expect(shown.state).toBe('working');
    expect(shown.allowed).toEqual(['pause', 'end']);
  });

  it('falls back to the server state for an unknown worker', () => {
    expect(reconcileWorker(worker, null, 2)).toBe(worker);
  });
});

describe('return delay', () => {
  it('is 3 seconds after a confirmed action and 10 seconds otherwise', () => {
    const confirmed = run(
      [{ type: 'acted', actionType: 'end', occurredAt: 'x' }],
      run([{ type: 'verified', worker, at: VERIFIED_AT }], entered()),
    );
    expect(returnDelayMs(confirmed)).toBe(3_000);
    expect(returnDelayMs(run([{ type: 'verified', worker, at: VERIFIED_AT }], entered()))).toBe(
      10_000,
    );
    expect(returnDelayMs(run(digits('12')))).toBe(10_000);
  });
});

describe('reset', () => {
  it('returns to an empty keypad from every step', () => {
    const steps = [
      entered(),
      run([{ type: 'verified', worker, at: VERIFIED_AT }], entered()),
      run([{ type: 'offlineWorker', member: { firstName: 'Tom', state: 'out' } }], entered()),
      { step: 'confirmed', type: 'end', firstName: 'Lena', occurredAt: 'x' } as const,
    ];
    for (const step of steps)
      expect(kioskFlowReducer(step, { type: 'reset' })).toEqual(initialKioskFlow);
  });

  it('counts everything but an untouched keypad as needing the idle return', () => {
    expect(needsIdleReturn(initialKioskFlow)).toBe(false);
    expect(needsIdleReturn(run(digits('1')))).toBe(true);
    expect(needsIdleReturn(run([{ type: 'verified', worker, at: VERIFIED_AT }], entered()))).toBe(
      true,
    );
  });
});
