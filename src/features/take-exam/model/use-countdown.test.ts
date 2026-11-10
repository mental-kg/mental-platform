import { it, expect, vi } from 'vitest';
import { remainingSeconds } from './use-countdown';
it('uses server time and monotonic elapsed time, never the device wall clock', () => {
  const attempt = {
    id: crypto.randomUUID(),
    status: 'active' as const,
    startedAt: '2026-01-01T00:00:00.000Z',
    expiresAt: '2026-01-01T00:01:00.000Z',
    serverNow: '2026-01-01T00:00:10.000Z',
    answers: {},
    receivedAt: 1000,
  };
  vi.spyOn(Date, 'now').mockReturnValue(0);
  expect(remainingSeconds(attempt, 11000)).toBe(40);
  expect(remainingSeconds(attempt, 100000)).toBe(0);
});
