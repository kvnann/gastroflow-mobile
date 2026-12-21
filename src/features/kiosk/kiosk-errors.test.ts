import { ApiError } from '@kvnann/gastroflow-contracts';
import { describe, expect, it } from 'vitest';
import { isDeviceRevoked, lockedMinutes } from './kiosk-errors';

describe('kiosk errors', () => {
  it('rounds the wait up to whole minutes', () => {
    const locked = (seconds: number): ApiError =>
      new ApiError(429, 'KIOSK_LOCKED', { details: { retryAfterSeconds: seconds } });
    expect(lockedMinutes(locked(900))).toBe(15);
    expect(lockedMinutes(locked(61))).toBe(2);
    expect(lockedMinutes(locked(1))).toBe(1);
  });

  it('falls back to one minute without details', () => {
    expect(lockedMinutes(new ApiError(429, 'KIOSK_LOCKED'))).toBe(1);
  });

  it('recognises only the revoked code', () => {
    expect(isDeviceRevoked(new ApiError(401, 'KIOSK_DEVICE_REVOKED'))).toBe(true);
    expect(isDeviceRevoked(new ApiError(401, 'UNAUTHENTICATED'))).toBe(false);
    expect(isDeviceRevoked(new Error('x'))).toBe(false);
  });
});
