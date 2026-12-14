import { expect, test, vi } from 'vitest';
import { finishJoin } from './finish-join';

test('runs refresh, select, then goes home', async () => {
  const calls: string[] = [];
  await finishJoin({
    refresh: () => Promise.resolve(void calls.push('refresh')),
    select: () => Promise.resolve(void calls.push('select')),
    goHome: () => calls.push('home'),
  });
  expect(calls).toEqual(['refresh', 'select', 'home']);
});

test('goes home when the refresh fails, without selecting', async () => {
  const select = vi.fn(() => Promise.resolve());
  const goHome = vi.fn();
  await finishJoin({ refresh: () => Promise.reject(new Error('offline')), select, goHome });
  expect(select).not.toHaveBeenCalled();
  expect(goHome).toHaveBeenCalledOnce();
});

test('goes home when select fails', async () => {
  const goHome = vi.fn();
  await finishJoin({
    refresh: () => Promise.resolve(),
    select: () => Promise.reject(new Error('boom')),
    goHome,
  });
  expect(goHome).toHaveBeenCalledOnce();
});
