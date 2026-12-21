import { useEffect, useRef } from 'react';

export interface IdleTimer {
  /** Restarts the countdown; every touch of the screen calls it. */
  touch(): void;
  cancel(): void;
}

/** Calls `onIdle` once `ms` pass without a `touch()`; starts counting immediately. */
export function idleTimer(onIdle: () => void, ms: number): IdleTimer {
  let handle: ReturnType<typeof setTimeout> | undefined;
  const start = (): void => {
    if (handle !== undefined) clearTimeout(handle);
    handle = setTimeout(() => {
      handle = undefined;
      onIdle();
    }, ms);
  };
  start();
  return {
    touch: start,
    cancel: () => {
      if (handle !== undefined) clearTimeout(handle);
      handle = undefined;
    },
  };
}

/**
 * Runs `onIdle` after `ms` without `touch()` while `active`. `resetKey` restarts the countdown
 * (a new screen state counts as a touch); the PIN and ticket are dropped by `onIdle`.
 */
export function useIdleReturn(
  active: boolean,
  ms: number,
  onIdle: () => void,
  resetKey: unknown,
): { touch: () => void } {
  const timer = useRef<IdleTimer | null>(null);
  const callback = useRef(onIdle);
  useEffect(() => {
    callback.current = onIdle;
  });
  useEffect(() => {
    if (!active) return undefined;
    const created = idleTimer(() => {
      callback.current();
    }, ms);
    timer.current = created;
    return () => {
      created.cancel();
      timer.current = null;
    };
  }, [active, ms, resetKey]);
  return {
    touch: () => {
      timer.current?.touch();
    },
  };
}
