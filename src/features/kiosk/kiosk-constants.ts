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
/** Life of a kiosk ticket on the server's clock; the tablet measures it as elapsed time. */
export const TICKET_TTL_MS = 300_000;
/** Longest wait the queue schedules; a row further ahead than this was written by a faster clock. */
export const FUTURE_ROW_GRACE_SECONDS = 3_600;
/** About a day of attempts at the slowest backoff; such a row no longer blocks unpairing or refreshes. */
export const MAX_ATTEMPTS = 288;
