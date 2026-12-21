import { timeTrackingDefaults } from '@kvnann/gastroflow-domain';
import { describe, expect, it } from 'vitest';
import { clockOffMinutes, showsClockWarning } from './clock-warning';

const now = new Date('2027-01-12T10:00:00.000Z');

describe('clockOffMinutes', () => {
  it('is 3 when the server is three minutes ahead', () => {
    expect(clockOffMinutes('2027-01-12T10:03:00.000Z', now)).toBe(3);
  });

  it('counts a tablet that is ahead the same way', () => {
    expect(clockOffMinutes('2027-01-12T09:57:00.000Z', now)).toBe(3);
  });

  it('is 0 for a few seconds', () => {
    expect(clockOffMinutes('2027-01-12T10:00:20.000Z', now)).toBe(0);
  });
});

describe('showsClockWarning', () => {
  it('shows the banner only above the drift tolerance', () => {
    const tolerance = timeTrackingDefaults.driftToleranceMinutes;
    expect(showsClockWarning(tolerance)).toBe(false);
    expect(showsClockWarning(tolerance + 1)).toBe(true);
    expect(showsClockWarning(clockOffMinutes('2027-01-12T10:03:00.000Z', now))).toBe(true);
  });
});
