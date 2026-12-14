import { beforeAll, describe, expect, test } from 'vitest';
import { i18n, initI18n } from '@/lib/i18n';
import { formatViolation } from './violations';

beforeAll(async () => {
  await initI18n('en');
});

describe('formatViolation', () => {
  test('shows limits in the unit of their rule', () => {
    const text = formatViolation(
      i18n.t,
      {
        code: 'MAX_DAILY_MINUTES',
        severity: 'hard',
        limit: 600,
        actual: 690,
        conflictingShiftId: null,
      },
      'en',
    );
    expect(text).toContain('10 h');
    expect(text).toContain('11.5 h');
  });

  test('overlap needs no numbers', () => {
    expect(
      formatViolation(
        i18n.t,
        { code: 'OVERLAP', severity: 'hard', limit: null, actual: null, conflictingShiftId: null },
        'en',
      ),
    ).toBe('The shift overlaps with another shift of this person.');
  });
});
