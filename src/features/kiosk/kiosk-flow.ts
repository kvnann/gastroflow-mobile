import type { ErrorCode, KioskEvent, KioskWorker } from '@kvnann/gastroflow-contracts';
import { allowedTimeEvents, type ClockState, type TimeEventType } from '@kvnann/gastroflow-domain';
import {
  CLOCK_CODE_MAX_DIGITS,
  CONFIRMATION_MS,
  IDLE_RETURN_MS,
  PIN_DIGITS,
  TICKET_TTL_MS,
} from './kiosk-constants';

/** The shortest clock code the server accepts. */
export const CLOCK_CODE_MIN_DIGITS = 3;

export type ErrorReason =
  | 'credentials'
  | 'not-member'
  | 'unknown-code'
  | 'ticket-expired'
  /** The action could not be saved on the tablet; nothing was queued. */
  | 'not-saved'
  | 'failed';

export interface KeypadState {
  step: 'keypad';
  field: 'clockCode' | 'pin';
  clockCode: string;
  pin: string;
}

export type KioskFlowState =
  | KeypadState
  | { step: 'verifying'; clockCode: string; pin: string }
  /** Verified online: the ticket stands in for the PIN, which is already gone. */
  | { step: 'worker'; clockCode: string; worker: KioskWorker; verifiedAt: number }
  /** Server unreachable: the PIN rides with the queued event and is checked at sync. */
  | {
      step: 'worker-offline';
      clockCode: string;
      pin: string;
      firstName: string;
      cachedState: ClockState;
    }
  | { step: 'locked'; minutes: number }
  | { step: 'error'; reason: ErrorReason; code?: ErrorCode }
  | { step: 'confirmed'; type: TimeEventType; firstName: string; occurredAt: string };

export type VerifyFailure =
  | { kind: 'credentials' }
  | { kind: 'not-member' }
  | { kind: 'locked'; minutes: number }
  | { kind: 'other'; code: ErrorCode };

export type KioskFlowEvent =
  | { type: 'digit'; digit: string }
  | { type: 'delete' }
  /** Clock code entered, on to the PIN. */
  | { type: 'next' }
  | { type: 'back' }
  /** `at` is the tablet's clock (ms) when the server answered. */
  | { type: 'verified'; worker: KioskWorker; at: number }
  | { type: 'verifyFailed'; failure: VerifyFailure }
  /** Verify could not reach the server; `member` is the cached roster entry for the clock code. */
  | { type: 'offlineWorker'; member: { firstName: string; state: ClockState } | null }
  | { type: 'acted'; actionType: TimeEventType; occurredAt: string }
  | { type: 'ticketExpired' }
  | { type: 'actFailed' }
  | { type: 'reset' };

export const initialKioskFlow: KeypadState = {
  step: 'keypad',
  field: 'clockCode',
  clockCode: '',
  pin: '',
};

const isDigit = (digit: string): boolean => /^[0-9]$/.test(digit);

/**
 * Keypad → verify → worker screen → action → confirmation → keypad. Whatever leaves the flow
 * (`reset`, an error, a lock) starts from an empty keypad, so a PIN or ticket never outlives the
 * worker's turn.
 */
export function kioskFlowReducer(state: KioskFlowState, event: KioskFlowEvent): KioskFlowState {
  if (event.type === 'reset') return initialKioskFlow;

  switch (state.step) {
    case 'keypad':
      return keypad(state, event);
    case 'locked':
    case 'error':
      // The next digit starts a fresh entry; the notice was shown with the keypad.
      return event.type === 'digit' ? keypad(initialKioskFlow, event) : state;
    case 'verifying':
      return verifying(state, event);
    case 'worker':
    case 'worker-offline':
      if (event.type === 'acted') {
        const firstName = state.step === 'worker' ? state.worker.firstName : state.firstName;
        return {
          step: 'confirmed',
          type: event.actionType,
          firstName,
          occurredAt: event.occurredAt,
        };
      }
      if (event.type === 'ticketExpired') return { step: 'error', reason: 'ticket-expired' };
      if (event.type === 'actFailed') return { step: 'error', reason: 'not-saved' };
      return state;
    case 'confirmed':
      return state;
  }
}

function keypad(state: KeypadState, event: KioskFlowEvent): KioskFlowState {
  switch (event.type) {
    case 'digit': {
      if (!isDigit(event.digit)) return state;
      if (state.field === 'clockCode') {
        if (state.clockCode.length >= CLOCK_CODE_MAX_DIGITS) return state;
        return { ...state, clockCode: state.clockCode + event.digit };
      }
      if (state.pin.length >= PIN_DIGITS) return state;
      const pin = state.pin + event.digit;
      return pin.length === PIN_DIGITS
        ? { step: 'verifying', clockCode: state.clockCode, pin }
        : { ...state, pin };
    }
    case 'delete':
      return state.field === 'clockCode'
        ? { ...state, clockCode: state.clockCode.slice(0, -1) }
        : { ...state, pin: state.pin.slice(0, -1) };
    case 'next':
      return state.field === 'clockCode' && state.clockCode.length >= CLOCK_CODE_MIN_DIGITS
        ? { ...state, field: 'pin' }
        : state;
    case 'back':
      return state.field === 'pin' ? { ...state, field: 'clockCode', pin: '' } : state;
    default:
      return state;
  }
}

function verifying(
  state: Extract<KioskFlowState, { step: 'verifying' }>,
  event: KioskFlowEvent,
): KioskFlowState {
  switch (event.type) {
    case 'verified':
      return {
        step: 'worker',
        clockCode: state.clockCode,
        worker: event.worker,
        verifiedAt: event.at,
      };
    case 'verifyFailed': {
      const { failure } = event;
      if (failure.kind === 'locked') return { step: 'locked', minutes: failure.minutes };
      if (failure.kind === 'credentials') return { step: 'error', reason: 'credentials' };
      if (failure.kind === 'not-member') return { step: 'error', reason: 'not-member' };
      return { step: 'error', reason: 'failed', code: failure.code };
    }
    case 'offlineWorker':
      if (event.member === null) return { step: 'error', reason: 'unknown-code' };
      return {
        step: 'worker-offline',
        clockCode: state.clockCode,
        pin: state.pin,
        firstName: event.member.firstName,
        cachedState: event.member.state,
      };
    default:
      return state;
  }
}

/** Actions the worker screen offers: the server's list online, the cached state's offline. */
export function allowedActions(state: KioskFlowState): TimeEventType[] {
  if (state.step === 'worker') return state.worker.allowed;
  if (state.step === 'worker-offline') return allowedTimeEvents(state.cachedState);
  return [];
}

/** The clock state the action leads to, kept in the roster so the next offline visit is right. */
export function stateAfter(type: TimeEventType): ClockState {
  if (type === 'pause') return 'paused';
  if (type === 'end') return 'out';
  return 'working';
}

/**
 * The event for a tapped action: ticket auth online, clock code and PIN offline. Null when the
 * action is not allowed or the ticket has run out (the worker then enters the PIN again).
 */
export function actionEvent(
  state: KioskFlowState,
  type: TimeEventType,
  now: Date,
  id: string,
): KioskEvent | null {
  if (!allowedActions(state).includes(type)) return null;
  if (state.step === 'worker') {
    // Elapsed time on the tablet, not its wall clock: the server checks skew-corrected times.
    if (now.getTime() - state.verifiedAt > TICKET_TTL_MS) return null;
    return {
      id,
      type,
      occurredAt: now.toISOString(),
      offline: false,
      auth: { kind: 'ticket', ticket: state.worker.ticket },
    };
  }
  if (state.step === 'worker-offline') {
    return {
      id,
      type,
      occurredAt: now.toISOString(),
      offline: true,
      auth: { kind: 'pin', clockCode: Number(state.clockCode), pin: state.pin },
    };
  }
  return null;
}

/** The clock code of the worker on screen, for the roster update after an action. */
export function workerClockCode(state: KioskFlowState): number | null {
  return state.step === 'worker' || state.step === 'worker-offline'
    ? Number(state.clockCode)
    : null;
}

/** Whether leaving the screen alone should clear it: everything but an untouched keypad. */
export function needsIdleReturn(state: KioskFlowState): boolean {
  return !(state.step === 'keypad' && state.clockCode === '' && state.pin === '');
}

/** How long a screen may stay untouched before the keypad returns. */
export function returnDelayMs(state: KioskFlowState): number {
  return state.step === 'confirmed' ? CONFIRMATION_MS : IDLE_RETURN_MS;
}

/**
 * The worker as the screen should show them. While this tablet still holds unsent events the
 * server's state is behind, so the roster's state (which already includes them) wins.
 */
export function reconcileWorker(
  worker: KioskWorker,
  cachedState: ClockState | null,
  pendingCount: number,
): KioskWorker {
  if (pendingCount === 0 || cachedState === null) return worker;
  return { ...worker, state: cachedState, allowed: allowedTimeEvents(cachedState) };
}
