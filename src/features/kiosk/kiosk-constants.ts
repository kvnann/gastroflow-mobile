/** Timings and limits of the kiosk; the plan's numbers live here and nowhere else. */
export const IDLE_RETURN_MS = 10_000;
export const CONFIRMATION_MS = 3_000;
export const ROSTER_REFRESH_MS = 15 * 60_000;
/** Seconds to wait after the 1st, 2nd, 3rd and every later failed send. */
export const BACKOFF_STEPS_SECONDS: readonly number[] = [5, 15, 60, 300];
export const BATCH_SIZE = 200;
export const UNPAIR_LONG_PRESS_MS = 3_000;
export const CLOCK_CODE_MAX_DIGITS = 7;
export const PIN_DIGITS = 4;
