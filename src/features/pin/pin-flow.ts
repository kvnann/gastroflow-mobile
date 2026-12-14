import { validatePin } from '@kvnann/gastroflow-domain';

export type PinFlowState =
  | { step: 'enter'; entry: string; first: ''; reason?: 'TOO_SIMPLE' | 'MISMATCH' }
  | { step: 'confirm'; entry: string; first: string }
  | { step: 'submitting'; pin: string }
  | { step: 'done' }
  | { step: 'error'; reason: string };

export type PinFlowEvent =
  | { type: 'digit'; digit: string }
  | { type: 'delete' }
  | { type: 'saved' }
  | { type: 'failed'; reason: string }
  | { type: 'retry' };

export const PIN_LENGTH = 4;

export const initialPinFlow: PinFlowState = { step: 'enter', entry: '', first: '' };

/**
 * State machine of setting a PIN: enter, confirm, submit. The rule is the shared `validatePin`,
 * so the app rejects exactly what the API would; a mismatch clears both entries. The PIN only
 * lives in this state while it is typed and submitted, never in storage.
 */
export function pinFlowReducer(state: PinFlowState, event: PinFlowEvent): PinFlowState {
  switch (event.type) {
    case 'digit': {
      if (state.step !== 'enter' && state.step !== 'confirm') return state;
      if (!/^[0-9]$/.test(event.digit) || state.entry.length >= PIN_LENGTH) return state;
      const entry = state.entry + event.digit;
      if (entry.length < PIN_LENGTH) {
        return state.step === 'enter'
          ? { step: 'enter', entry, first: '' }
          : { step: 'confirm', entry, first: state.first };
      }
      if (state.step === 'enter') {
        const check = validatePin(entry);
        if (check.ok) return { step: 'confirm', entry: '', first: entry };
        // Only digits reach here, so the one failure left is the too-simple rule.
        return { step: 'enter', entry: '', first: '', reason: 'TOO_SIMPLE' };
      }
      if (entry === state.first) return { step: 'submitting', pin: entry };
      return { step: 'enter', entry: '', first: '', reason: 'MISMATCH' };
    }
    case 'delete':
      if ((state.step !== 'enter' && state.step !== 'confirm') || state.entry === '') return state;
      return { ...state, entry: state.entry.slice(0, -1) };
    case 'saved':
      return state.step === 'submitting' ? { step: 'done' } : state;
    case 'failed':
      return state.step === 'submitting' ? { step: 'error', reason: event.reason } : state;
    case 'retry':
      return state.step === 'error' ? initialPinFlow : state;
  }
}
