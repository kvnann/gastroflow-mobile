import { pinFlowReducer, initialPinFlow, type PinFlowEvent, type PinFlowState } from './pin-flow';

function run(digits: string[], from: PinFlowState = initialPinFlow): PinFlowState {
  return digits.reduce<PinFlowState>(
    (state, digit) => pinFlowReducer(state, { type: 'digit', digit }),
    from,
  );
}

describe('pinFlowReducer', () => {
  it('starts at enter with nothing typed', () => {
    expect(initialPinFlow).toMatchObject({ step: 'enter', entry: '' });
  });

  it('rejects a simple pin before confirmation, with the shared rule', () => {
    for (const pin of ['1234', '4321', '0000', '9999', '5678']) {
      expect(run(Array.from(pin))).toMatchObject({
        step: 'enter',
        entry: '',
        reason: 'TOO_SIMPLE',
      });
    }
  });

  it('asks for confirmation once a valid pin is complete', () => {
    expect(run(Array.from('1357'))).toMatchObject({ step: 'confirm', entry: '', first: '1357' });
  });

  it('restarts on a mismatch and clears both entries', () => {
    const state = run(Array.from('13571358'));
    expect(state).toMatchObject({ step: 'enter', entry: '', first: '', reason: 'MISMATCH' });
  });

  it('submits when both entries match', () => {
    expect(run(Array.from('13571357'))).toMatchObject({ step: 'submitting', pin: '1357' });
  });

  it('ignores non-digits and input past four digits', () => {
    expect(run(['a', '1', ' ', '3'])).toMatchObject({ entry: '13' });
    const submitting = run(Array.from('13571357'));
    expect(run(['9'], submitting)).toBe(submitting);
  });

  it('deletes the last digit, and does nothing on an empty entry', () => {
    const typed = run(['1', '3']);
    expect(pinFlowReducer(typed, { type: 'delete' })).toMatchObject({ entry: '1' });
    expect(pinFlowReducer(initialPinFlow, { type: 'delete' })).toBe(initialPinFlow);
  });

  it('clears the reason when typing resumes', () => {
    expect(run(['1'], run(Array.from('1234')))).not.toHaveProperty('reason');
  });

  it('finishes on success and drops the pin from state', () => {
    const done = pinFlowReducer(run(Array.from('13571357')), { type: 'saved' });
    expect(done).toEqual({ step: 'done' });
  });

  it('keeps no pin when the server rejects it, and starts over', () => {
    const failed = pinFlowReducer(run(Array.from('13571357')), {
      type: 'failed',
      reason: 'PIN_TOO_SIMPLE',
    });
    expect(failed).toEqual({ step: 'error', reason: 'PIN_TOO_SIMPLE' });
    expect(pinFlowReducer(failed, { type: 'retry' })).toEqual(initialPinFlow);
  });

  it('ignores saved/failed outside submitting', () => {
    const events: PinFlowEvent[] = [{ type: 'saved' }, { type: 'failed', reason: 'X' }];
    for (const event of events) {
      expect(pinFlowReducer(initialPinFlow, event)).toBe(initialPinFlow);
    }
  });
});
