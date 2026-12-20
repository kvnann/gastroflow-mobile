import { describe, expect, it } from 'vitest';
import { formatDays } from './days-format';

describe('formatDays', () => {
  it('writes half days with the locale decimal and unit', () => {
    expect(formatDays(0.5, 'de')).toBe('0,5 Tage');
    expect(formatDays(2.5, 'de')).toBe('2,5 Tage');
    expect(formatDays(1, 'de')).toBe('1 Tag');
    expect(formatDays(1, 'en')).toBe('1 day');
    expect(formatDays(2.5, 'en')).toBe('2.5 days');
  });
});
