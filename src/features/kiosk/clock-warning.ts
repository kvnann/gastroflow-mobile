import { timeTrackingDefaults } from '@kvnann/gastroflow-domain';

/** Whole minutes between the server's clock and the tablet's, whichever way the tablet is off. */
export function clockOffMinutes(serverTime: string, now: Date): number {
  return Math.round(Math.abs(Date.parse(serverTime) - now.getTime()) / 60_000);
}

/** The server corrects the times anyway (plan 4.1); the banner only tells staff to fix the tablet. */
export function showsClockWarning(
  offMinutes: number,
  tolerance: number = timeTrackingDefaults.driftToleranceMinutes,
): boolean {
  return offMinutes > tolerance;
}
