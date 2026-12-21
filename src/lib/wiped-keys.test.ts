import { describe, expect, it } from 'vitest';
import { wipedKeys } from './wiped-keys';

describe('wipedKeys', () => {
  it('includes the kiosk device token and context', () => {
    expect(wipedKeys).toContain('kiosk-device-token');
    expect(wipedKeys).toContain('kiosk-device-context');
  });
});
