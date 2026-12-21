import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { idleTimer } from './use-idle-return';

describe('idleTimer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('fires once after the idle time', () => {
    const onIdle = vi.fn();
    idleTimer(onIdle, 10_000);
    vi.advanceTimersByTime(9_999);
    expect(onIdle).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onIdle).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(60_000);
    expect(onIdle).toHaveBeenCalledTimes(1);
  });

  it('restarts on every touch', () => {
    const onIdle = vi.fn();
    const timer = idleTimer(onIdle, 10_000);
    vi.advanceTimersByTime(9_000);
    timer.touch();
    vi.advanceTimersByTime(9_000);
    expect(onIdle).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1_000);
    expect(onIdle).toHaveBeenCalledTimes(1);
  });

  it('does not fire after cancel', () => {
    const onIdle = vi.fn();
    idleTimer(onIdle, 10_000).cancel();
    vi.advanceTimersByTime(20_000);
    expect(onIdle).not.toHaveBeenCalled();
  });
});
