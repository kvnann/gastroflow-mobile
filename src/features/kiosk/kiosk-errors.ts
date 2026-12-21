import { ApiError, kioskLockedDetailsSchema } from '@kvnann/gastroflow-contracts';
import type { TFunction } from 'i18next';
import { errorMessage } from '@/features/auth/auth-errors';

/** Whole minutes (at least one) a `KIOSK_LOCKED` answer asks the worker to wait. */
export function lockedMinutes(error: ApiError): number {
  const details = kioskLockedDetailsSchema.safeParse(error.details);
  return Math.max(1, Math.ceil((details.success ? details.data.retryAfterSeconds : 60) / 60));
}

export function isDeviceRevoked(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'KIOSK_DEVICE_REVOKED';
}

/** Text for a failed kiosk call; a wrong code and a wrong PIN read the same, so neither is guessable. */
export function kioskErrorMessage(t: TFunction, error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === 'KIOSK_LOCKED') return t('kiosk:locked', { minutes: lockedMinutes(error) });
    if (error.code === 'KIOSK_CREDENTIALS_INVALID') return t('kiosk:unknownCode');
  }
  return errorMessage(t, error);
}

/** The server could not be reached (or is down behind a gateway): the tablet may work offline. */
export function isOfflineFailure(error: unknown): boolean {
  return error instanceof ApiError && (error.code === 'NETWORK_ERROR' || error.status >= 500);
}
