import { describe, expect, test } from 'vitest';
import { withAlpha } from './with-alpha';

describe('withAlpha', () => {
  test('turns a six-digit hex colour into rgba', () => {
    expect(withAlpha('#D3DBF1', 0.35)).toBe('rgba(211, 219, 241, 0.35)');
  });

  test('expands a three-digit hex colour', () => {
    expect(withAlpha('#fff', 0)).toBe('rgba(255, 255, 255, 0)');
  });

  test('rejects anything else', () => {
    expect(() => withAlpha('red', 1)).toThrow('Invalid hex color: red');
  });
});
